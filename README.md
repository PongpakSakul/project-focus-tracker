# FocusLog

เว็บแอพสำหรับจัดลำดับโปรเจค แยกกล่องกำลังทำ (Active Focus) กับกล่องพักไว้ก่อน (Parking Lot) บันทึกความก้าวหน้า และจดขั้นตอนถัดไป รองรับทั้งโหมดออฟไลน์ในเครื่องและซิงค์ข้ามเครื่องผ่าน Vercel + Upstash Redis

## ใช้งานในเครื่อง (Local)
เปิดไฟล์ `index.html` ในเบราว์เซอร์ หรือรัน:

```bash
python3 -m http.server 4173
```

## Deploy บน Vercel พร้อมซิงค์คลาวด์ (Upstash Redis + Passcode)
1. Push โปรเจคขึ้น GitHub
2. Import โปรเจคเข้า Vercel แล้วกด **Deploy**
3. ในหน้าโปรเจค Vercel ไปที่ **Storage → Create Database / Marketplace → Upstash Redis** (แพ็กเกจ Free) แล้วกด **Connect** เข้ากับโปรเจคนี้
4. ไปที่ **Settings → Environment Variables** เพิ่มตัวแปร:
   - `APP_PASSCODE` = รหัสผ่านส่วนตัวที่คุณตั้งเอง
5. กด **Redeploy** 1 ครั้งเพื่อให้ Environment Variables เริ่มทำงาน
