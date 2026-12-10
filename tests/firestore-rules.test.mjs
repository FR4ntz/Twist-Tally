// Menguji firestore.rules terhadap emulator, memakai fungsi tulis asli dari lib/actions.ts.
// Jalankan dengan `npm run test:rules` (butuh Java 21+).
import assert from "node:assert/strict";
import { registerHooks } from "node:module";
import { after, before, test } from "node:test";

const LIB = new URL("../lib/", import.meta.url).href;
registerHooks({
  resolve(specifier, context, nextResolve) {
    const bare = specifier.startsWith("./") && !/\.[a-z]+$/.test(specifier);
    return nextResolve(bare && context.parentURL?.startsWith(LIB) ? `${specifier}.ts` : specifier, context);
  },
});

const PROJECT = "demo-twist-tally";
process.env.NEXT_PUBLIC_FIREBASE_API_KEY = "demo-key";
process.env.NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN = `${PROJECT}.firebaseapp.com`;
process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID = PROJECT;
process.env.NEXT_PUBLIC_FIREBASE_APP_ID = "demo-app";

assert.ok(process.env.FIRESTORE_EMULATOR_HOST, "Emulator Firestore belum jalan. Pakai `npm run test:rules`.");

const { auth, db } = await import("../lib/firebase.ts");
const actions = await import("../lib/actions.ts");
const { DEFAULT_SETTINGS } = await import("../lib/points.ts");
const { connectAuthEmulator, createUserWithEmailAndPassword, signInWithEmailAndPassword } = await import("firebase/auth");
const {
  collection,
  connectFirestoreEmulator,
  doc,
  getDoc,
  getDocs,
  serverTimestamp,
  setDoc,
  terminate,
  updateDoc,
  writeBatch,
} = await import("firebase/firestore");

const [host, port] = process.env.FIRESTORE_EMULATOR_HOST.split(":");
connectFirestoreEmulator(db, host, Number(port));
connectAuthEmulator(auth, `http://${process.env.FIREBASE_AUTH_EMULATOR_HOST}`, { disableWarnings: true });

const PASSWORD = "rahasia123";
const ids = {};

const loginAs = (who) => signInWithEmailAndPassword(auth, `${who}@contoh.test`, PASSWORD);
const read = async (...path) => (await getDoc(doc(db, ...path))).data();
const denied = (promise) => assert.rejects(promise, { code: "permission-denied" });

async function register(who) {
  const { user } = await createUserWithEmailAndPassword(auth, `${who}@contoh.test`, PASSWORD);
  await setDoc(doc(db, "users", user.uid), {
    name: who,
    email: user.email,
    points: 0,
    lifetimePoints: 0,
    totalBottles: 0,
    createdAt: serverTimestamp(),
  });
  return user.uid;
}

async function setBalance(points) {
  await loginAs("admin");
  await updateDoc(doc(db, "users", ids.user), { points });
  await loginAs("user");
}

/** Menulis voucher langsung seperti dari konsol browser, dengan bagian transaksi yang bisa dihilangkan. */
function forgeVoucher({ pay, takeStock, extraVoucher = false }, balance, stock) {
  const batch = writeBatch(db);
  const redemptionIds = [doc(collection(db, "redemptions")).id];
  if (extraVoucher) redemptionIds.push(doc(collection(db, "redemptions")).id);

  for (const id of redemptionIds) {
    batch.set(doc(db, "redemptions", id), {
      uid: ids.user,
      userName: "user",
      rewardId: ids.reward,
      rewardName: "Tote",
      cost: 50,
      code: "PALSU234",
      status: "baru",
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    batch.set(doc(db, "users", ids.user, "ledger", id), {
      type: "tukar",
      points: -50,
      rewardName: "Tote",
      redemptionId: id,
      createdAt: serverTimestamp(),
    });
  }
  if (pay) batch.update(doc(db, "users", ids.user), { points: balance - 50, lastRedeemId: redemptionIds[0] });
  if (takeStock) batch.update(doc(db, "rewards", ids.reward), { stock: stock - 1, lastRedeemId: redemptionIds[0] });
  return batch.commit();
}

before(async () => {
  ids.admin = await register("admin");
  await actions.claimFirstAdmin(ids.admin);
  await actions.saveSettings(DEFAULT_SETTINGS);
  ids.bin = await actions.saveBin(null, { name: "Bin Uji", location: "Lab", capacityBottles: 50 });
  await actions.saveReward(null, {
    name: "Tote",
    description: "",
    category: "Merchandise",
    pointsCost: 50,
    stock: 5,
    active: true,
    imageUrl: "",
  });
  ids.reward = (await getDocs(collection(db, "rewards"))).docs[0].id;
  ids.user = await register("user");
});

after(() => terminate(db));

test("voucher tanpa potong saldo dan stok ditolak", async () => {
  await setBalance(0);
  await denied(forgeVoucher({ pay: false, takeStock: false }, 0, 5));
});

test("voucher yang hanya mengurangi stok ditolak", async () => {
  await setBalance(0);
  await denied(forgeVoucher({ pay: false, takeStock: true }, 0, 5));
});

test("voucher yang dibayar tanpa mengurangi stok ditolak", async () => {
  await setBalance(100);
  await denied(forgeVoucher({ pay: true, takeStock: false }, 100, 5));
});

test("dua voucher dengan satu pembayaran ditolak", async () => {
  await setBalance(100);
  await denied(forgeVoucher({ pay: true, takeStock: true, extraVoucher: true }, 100, 5));
});

test("saldo kurang tidak bisa menukar", async () => {
  await setBalance(10);
  await denied(forgeVoucher({ pay: true, takeStock: true }, 10, 5));
});

test("penukaran normal memotong saldo dan stok", async () => {
  await setBalance(120);
  const user = { id: ids.user, ...(await read("users", ids.user)) };
  const reward = { id: ids.reward, ...(await read("rewards", ids.reward)) };
  const voucher = await actions.redeemReward(user, reward);
  ids.voucher = voucher;

  assert.equal((await read("users", ids.user)).points, 70);
  assert.equal((await read("rewards", ids.reward)).stock, 4);
  assert.equal((await read("redemptions", voucher.id)).status, "baru");
});

test("admin membatalkan penukaran, saldo dan stok kembali", async () => {
  await loginAs("admin");
  await actions.setRedemptionStatus(ids.voucher, "dibatalkan");
  assert.equal((await read("users", ids.user)).points, 120);
  assert.equal((await read("rewards", ids.reward)).stock, 5);
});

test("alur sambung, setor, dan klaim tetap jalan", async () => {
  await loginAs("user");
  await actions.connectToBin(ids.bin, { id: ids.user, name: "user" }, 5);

  await loginAs("admin");
  const bin = { id: ids.bin, ...(await read("bins", ids.bin)) };
  const { depositId } = await actions.createDeposit(bin, [12, 30], DEFAULT_SETTINGS, { keepSession: true });

  await loginAs("user");
  await actions.claimDeposit(ids.user, depositId);
  const profile = await read("users", ids.user);
  assert.equal(profile.points, 145);
  assert.equal(profile.lifetimePoints, 25);
});

test("pengguna biasa tidak bisa mengoreksi saldonya sendiri", async () => {
  await loginAs("user");
  await denied(actions.adjustPoints(ids.user, 1000, "iseng", ids.user));
});

test("admin mengoreksi saldo dan tercatat di riwayat", async () => {
  await loginAs("admin");
  await actions.adjustPoints(ids.user, -45, "salah hitung", ids.admin);
  const profile = await read("users", ids.user);
  assert.equal(profile.points, 100);
  assert.equal(profile.lifetimePoints, 25);

  const entries = (await getDocs(collection(db, "users", ids.user, "ledger"))).docs.map((d) => d.data());
  assert.ok(entries.some((e) => e.type === "koreksi" && e.points === -45 && e.note === "salah hitung"));
});

test("koreksi tidak boleh membuat saldo minus", async () => {
  await loginAs("admin");
  await assert.rejects(actions.adjustPoints(ids.user, -999, "terlalu besar", ids.admin), /kurang dari 0/);
});
