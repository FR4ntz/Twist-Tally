#include <Servo.h>

const int trigPin = 6;
const int echoPin = 5;

const float JarakSensor = 30.00;
const float threshold = 2.00;

const int sudutNormal = 0;
const int sudutFlapTurun = 180;

Servo myServo;

bool sudahDiproses = false;

int hitungDeteksi = 0;
int hitungKosong = 0;

float HitungJarak() {
  digitalWrite(trigPin, LOW);
  delayMicroseconds(2);

  digitalWrite(trigPin, HIGH);
  delayMicroseconds(10);
  digitalWrite(trigPin, LOW);

  unsigned long durasi = pulseIn(echoPin, HIGH, 30000UL);

  if (durasi == 0) {
    return -1;
  }

  float jarak = durasi * 0.0343 / 2;
  return jarak;
}


// Membaca sensor 5 kali dan mencari nilai median
float HitungJarakStabil() {

  float data[5];
  int jumlahData = 0;

  for (int i = 0; i < 5; i++) {

    float hasil = HitungJarak();

    if (hasil > 0) {
      data[jumlahData] = hasil;
      jumlahData++;
    }

    delay(60);
  }

  if (jumlahData < 3) {
    return -1;
  }

  // Mengurutkan data dari kecil ke besar
  for (int i = 0; i < jumlahData - 1; i++) {
    for (int j = i + 1; j < jumlahData; j++) {

      if (data[i] > data[j]) {
        float sementara = data[i];
        data[i] = data[j];
        data[j] = sementara;
      }
    }
  }

  // Mengambil nilai tengah
  return data[jumlahData / 2];
}


void setup() {
  Serial.begin(9600);

  pinMode(trigPin, OUTPUT);
  pinMode(echoPin, INPUT);

  myServo.attach(9);
  myServo.write(sudutNormal);

  Serial.println("Smart Bin Started");
}


void loop() {

  float jarak = HitungJarakStabil();

  if (jarak < 0) {
    Serial.println("Pembacaan sensor gagal");

    delay(300);
    return;
  }

  Serial.print("Jarak Sensor: ");
  Serial.print(jarak);
  Serial.println(" cm");

  float tinggiBotol = JarakSensor - jarak;

  if (tinggiBotol < 0) {
    tinggiBotol = 0;
  }

  Serial.print("Tinggi Botol: ");
  Serial.print(tinggiBotol);
  Serial.println(" cm");


  // Kondisi belum ada botol yang diproses
  if (!sudahDiproses) {

    if (tinggiBotol > threshold) {

      hitungDeteksi++;

      Serial.print("Konfirmasi deteksi: ");
      Serial.println(hitungDeteksi);

    }
    else {

      hitungDeteksi = 0;

      Serial.println("Tidak ada botol");
      myServo.write(sudutNormal);
    }


    // Harus terdeteksi 3 kali berturut-turut
    if (hitungDeteksi >= 3) {

      sudahDiproses = true;
      hitungDeteksi = 0;

      Serial.println("Botol terdeteksi secara stabil");
      Serial.println("Menunggu 2 detik...");

      delay(2000);


      // Pengukuran ulang
      float jarakBaru = HitungJarakStabil();

      if (jarakBaru >= 0) {

        tinggiBotol = JarakSensor - jarakBaru;

        if (tinggiBotol < 0) {
          tinggiBotol = 0;
        }

        Serial.print("Tinggi Botol Setelah Pengukuran: ");
        Serial.print(tinggiBotol);
        Serial.println(" cm");


        if (tinggiBotol > threshold) {

          Serial.println("Pengukuran selesai");
          Serial.println("Menunggu 2 detik sebelum flap terbuka...");

          delay(2000);

          Serial.println("MG996R membuka flap");

          myServo.write(sudutFlapTurun);

          delay(5000);

          Serial.println("MG996R menutup flap");

          myServo.write(sudutNormal);

        }
        else {

          Serial.println("Pembacaan tidak konsisten");
          Serial.println("Tidak ada botol yang diproses");

        }

      }
      else {

        Serial.println("Pengukuran ulang gagal");

      }

      Serial.println("----------------------");
    }
  }


  // Kondisi setelah satu botol diproses
  else {

    if (tinggiBotol <= threshold) {

      hitungKosong++;

      Serial.print("Konfirmasi area kosong: ");
      Serial.println(hitungKosong);

    }
    else {

      hitungKosong = 0;

      Serial.println("Menunggu botol meninggalkan area sensor");

    }


    // Siap mendeteksi botol berikutnya setelah
    // 3 kali pembacaan kondisi kosong
    if (hitungKosong >= 3) {

      sudahDiproses = false;
      hitungKosong = 0;

      Serial.println("Area kosong");
      Serial.println("Siap mendeteksi botol berikutnya");

    }
  }

  Serial.println("----------------------");

  delay(200);
}
