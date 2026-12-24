# Reasoning Trace — Dreamy Cups (DTI201)

บันทึกเหตุผลและการตัดสินใจเชิงเทคนิคระหว่างพัฒนาและปรับปรุงเว็บแอปพลิเคชันร้านกาแฟ **Dreamy Cups**

---

## Trace 01: การคำนวณราคาสั่งซื้อฝั่งเซิร์ฟเวอร์และ Snapshot ราคาสินค้า
- **ปัญหา:** หาก Backend เชื่อ `price` และ `name` ที่ส่งมาจากหน้าเว็บ ผู้ใช้สามารถแก้ไข JSON เพื่อสั่งซื้อราคาถูกกว่าความเป็นจริงได้ อีกทั้งการบวกทศนิยมใน JavaScript อาจคลาดเคลื่อน และเมื่อร้านปรับราคาเมนู ยอดบิลเก่าไม่ควรเปลี่ยนตาม
- **หลักฐาน:** แผนภาพ `docs/ER-Diagram.html` แยก `MENU_ITEM` กับ `ORDER_ITEM` ออกจากกัน และเดิม `POST /api/orders` คำนวณ `totalAmount` จาก `item.price` ใน `req.body` โดยตรง
- **ทางเลือก:**
  1. เชื่อค่า `price` และ `name` จาก Client แล้วบวกยอดรวมทันที
  2. ดึงราคาและชื่อจริงจาก `MenuItem` ใน MongoDB ทุกครั้งที่สร้างออเดอร์ เช็ก `inStock` แล้วเก็บเป็น snapshot ใน `ORDER_ITEM` พร้อมปัดทศนิยม 2 ตำแหน่ง (`Math.round(... * 100) / 100`)
- **การตัดสินใจ:** เลือกวิธีที่ 2 ใน `backend/src/app.js` และจำกัด `quantity` เป็นจำนวนเต็มบวก (`Number.isInteger`) รวมถึง `enum` ของ `sweetness` และ `pickupNote` ใน `backend/src/models/Order.js`
- **การตรวจสอบ:** ทดสอบยิง `POST /api/orders` ด้วย `curl.exe` โดยปลอม `name: "Fake"` และ `price: 1` สำหรับเมนู Matcha Cream Frappe with Java Chip พบว่าระบบตอบกลับ `201 Created` โดยแก้ไขชื่อกลับเป็นชื่อจริงใน MongoDB และคิด `totalAmount: 145` ตามราคาจริง
- **บทเรียน:** ข้อมูลราคาและธุรกรรมต้องยึดฝั่งเซิร์ฟเวอร์เป็นแหล่งความจริงเดียว (single source of truth) และเก็บ snapshot แยกจากข้อมูลเมนูปัจจุบัน

---

## Trace 02: การเชื่อมต่อ Frontend (Vite/React) กับ Backend (Express)
- **ปัญหา:** การเขียน URL พอร์ตเต็ม (`http://localhost:3001/api`) ไว้ในโค้ด React ทำให้ย้ายสภาพแวดล้อมยาก และติดข้อจำกัด CORS เมื่อเรียกข้าม origin
- **หลักฐาน:** เดิม `src/App.tsx` ใช้ `const API_BASE = 'http://localhost:3001/api'` และ `vite.config.ts` ยังไม่มี `server.proxy`
- **ทางเลือก:**
  1. เขียน URL เต็มใน React ต่อไปและเปิด `Access-Control-Allow-Origin: *` อย่างเดียว
  2. ตั้งค่า `server.proxy` ใน `vite.config.ts` ส่งต่อ `/api` ไปที่ `http://localhost:3001` แล้วเปลี่ยน React มาเรียก relative path `/api`
- **การตัดสินใจ:** เลือกวิธีที่ 2 ใน `vite.config.ts` และ `src/App.tsx` ควบคู่กับการรองรับตัวแปร `CORS_ORIGIN` ใน `backend/src/app.js` (ค่าเริ่มต้น `*` เมื่อไม่ได้กำหนด)
- **การตรวจสอบ:** รัน Backend ที่พอร์ต `3001` และ Vite ที่พอร์ต `5173` แล้วเปิดแท็บ Network ตรวจคำขอ `/api/menu` และ `/api/orders` ผ่าน Proxy ด้วยสถานะ `200 OK`
- **บทเรียน:** การแยกการตั้งค่า host/port ไว้ใน config ช่วยให้โค้ด frontend สะอาดและปรับใช้ได้หลายสภาพแวดล้อม

---

## Trace 03: การแยกค่าตั้งค่าลับออกจาก Git Repository และการเช็กก่อนสตาร์ท
- **ปัญหา:** Backend ต้องใช้ `MONGODB_URI` และ `PORT` ซึ่งไม่ควรหลุดขึ้น GitHub และหากลืมตั้งค่า `.env` เซิร์ฟเวอร์ควรแจ้งสาเหตุชัดเจน
- **หลักฐาน:** ข้อกำหนดความปลอดภัยของรายวิชาห้าม commit ไฟล์ `.env` ขึ้น GitHub
- **ทางเลือก:**
  1. เขียน connection string ไว้ในโค้ดชั่วคราว
  2. แยกเก็บใน `backend/.env` (กันด้วย `.gitignore`), ส่งเฉพาะ `backend/.env.example`, และตรวจค่า `MONGODB_URI` ก่อนเรียก `mongoose.connect`
- **การตัดสินใจ:** เลือกวิธีที่ 2 และเพิ่มการตรวจ `if (!uri)` พร้อมข้อความ error ชัดเจนใน `backend/src/server.js` รวมถึงเพิ่มสคริปต์ `npm start` ใน `backend/package.json`
- **การตรวจสอบ:** รัน `git check-ignore -v backend/.env` และตรวจ `git status` รวมถึงหน้า GitHub โฟลเดอร์ `backend/` เพื่อยืนยันว่าไม่มีไฟล์ `.env` ติดขึ้นไป
- **บทเรียน:** การป้องกันทั้งฝั่ง Git (`.gitignore`) และฝั่งโค้ด (startup env check) ช่วยลดความเสี่ยงด้านความปลอดภัยและความสับสนตอนติดตั้งบนเครื่องอื่น

---

## Trace 04: การจัดการสถานะ Loading, Error และ Empty อย่างซื่อสัตย์
- **ปัญหา:** เดิม `src/App.tsx` กลืน error ด้วย `.catch(() => {})` และสร้างข้อมูลปลอม (`FALLBACK_MENU`, `fallbackOrder`, `localItem`) ทำให้แสดงว่าสั่งซื้อหรือเพิ่มเมนูสำเร็จแม้ Backend/MongoDB ล่ม
- **หลักฐาน:** เมื่อ API ติดต่อไม่ได้หรือส่ง `422` ผู้ใช้ไม่สามารถแยกได้ว่าระบบบันทึกข้อมูลลงฐานข้อมูลจริงหรือไม่
- **ทางเลือก:**
  1. คงข้อมูล fallback ปลอมไว้เพื่อไม่ให้หน้าเว็บดูว่าง
  2. ลบ fallback ปลอมออก แสดงสถานะ `loading`, `error` (พร้อมปุ่ม `Retry`), และ `empty` ตามจริง รวมถึงเก็บสินค้าในตะกร้าไว้หากส่งออเดอร์ไม่สำเร็จ และใช้ `AbortController` ยกเลิก request เก่าเมื่อ unmount
- **การตัดสินใจ:** เลือกวิธีที่ 2 ใน `src/App.tsx` และปรับข้อความหน้า Order History ให้ระบุชัดว่าแสดงสูงสุด **10 รายการล่าสุด** ตรงกับ `.limit(10)` ของ `GET /api/orders`
- **การตรวจสอบ:** ทดสอบโหลดหน้าเมื่อเปิด/ปิด Backend เพื่อยืนยันว่าหน้าเว็บแสดงสถานะโหลดและข้อความแจ้งเตือนจริง พร้อมปุ่ม `Retry` และไม่แกล้งขึ้นว่าสำเร็จเมื่อเกิด error
- **บทเรียน:** ระบบฟูลสแตกที่ดีไม่ควรซ่อนความล้มเหลวของ API ด้วยข้อมูลจำลอง เพราะทำให้ผู้ใช้เข้าใจผิดว่าข้อมูลถูกบันทึกแล้ว

---

## Trace 05: การตรวจสอบข้อมูล (Validation) และ Global Error Handling
- **ปัญหา:** หากส่งข้อมูลผิดรูปแบบหรือ JSON เสียเข้า API โดยตรง (เช่น `price: 0.5`, `quantity: -2`, `sweetness: "999%"`, หรือ `{bad-json`) เดิม Express ขาด error-handling middleware กลางและส่งรายละเอียดความผิดพลาดไม่ชัด
- **หลักฐาน:** เดิม `POST /api/menu` ตรวจเพียง `numPrice <= 0` ทำให้ `0.5` ผ่านเงื่อนไข และ `Order.js` ไม่มี `enum` ของ `sweetness`
- **ทางเลือก:**
  1. ตรวจข้อมูลเฉพาะฟอร์มหน้าบ้าน
  2. ตรวจทั้งหน้าบ้าน (UX) และหลังบ้าน (Security) ส่งกลับรูปแบบ `application/problem+json` พร้อม `errors` แยกรายฟิลด์ (`422`), `X-Request-Id`, `GET /api/health`, `404` handler และ global error middleware (`400`, `409`, `422`, `500`)
- **การตัดสินใจ:** เลือกวิธีที่ 2 และแก้บั๊กหน้าบ้านที่เคยส่ง `'50% Sweet'` ให้ส่ง `'50%'` ตรงตาม schema รวมถึงแก้ `Number(newPrice) || 100` ที่เคยเปลี่ยนค่า `0` เป็น `100`
- **การตรวจสอบ:** ทดสอบด้วย `curl.exe` ยิง `GET /api/health` (`200 ok/connected`), `POST /api/menu` ราคา `0.5` (`422` พร้อม `errors.price`), JSON พัง `{bad-json` (`400 Malformed JSON body`), และ `POST /api/orders` ที่ `quantity: -2` กับ `sweetness: "999%"` (`422` พร้อม `errors` ทั้งสองช่อง)
- **บทเรียน:** การตรวจข้อมูลฝั่ง backend และมี error middleware กลางช่วยป้องกันข้อมูลขยะและกัน stack trace หลุดออกไป

---

## Trace 06: การบันทึก Image URL ลง MongoDB และป้องกัน URL อันตราย
- **ปัญหา:** เดิมฟอร์ม `Manage Catalog` มีช่อง `Image URL` แต่ `MenuItem.js` ไม่มีฟิลด์ `image` ทำให้เมื่อกดรีเฟรชหน้าเว็บรูปที่ผู้ใช้กรอกหายไป และขาดการกรองโปรโตคอล URL ที่อันตราย (เช่น `javascript:`)
- **หลักฐาน:** ในโค้ดเดิม `POST /api/menu` ไม่ได้อ่านฟิลด์ `image` จาก `req.body` และเก็บไว้เฉพาะใน React state ชั่วคราว
- **ทางเลือก:**
  1. เก็บรูปไว้ใน state หรือ `localStorage` ฝั่งเบราว์เซอร์
  2. เพิ่มฟิลด์ `image` ใน `MenuItem.js` พร้อมตัวตรวจ `isValidImageUrl` ให้รับเฉพาะ `http://` หรือ `https://` (หรือค่าว่าง) ทั้งฝั่ง API และฟอร์มหน้าบ้าน และใส่ `onError` fallback เป็นรูปประจำหมวดหมู่
- **การตัดสินใจ:** เลือกวิธีที่ 2 เพื่อให้รูปถูกเก็บใน MongoDB ถาวรและปลอดภัยจากการใส่โปรโตคอลที่ไม่ปลอดภัย
- **การตรวจสอบ:** ทดสอบด้วย `curl.exe` ส่ง `image: "javascript:alert(1)"` ไปยัง `POST /api/menu` พบว่าถูกปฏิเสธด้วย `422` พร้อม `errors.image` และยืนยันการแสดงผลหลังรีเฟรชเมื่อเพิ่มเมนูด้วยลิงก์ `https://` จริงในหน้าเว็บ
- **บทเรียน:** ฟิลด์ URL ที่รับจากผู้ใช้ต้องตรวจสอบโปรโตคอลก่อนจัดเก็บและนำไปใส่ใน attribute ของ HTML เสมอ

---

## Trace 07: การแก้ CSS Reset, Accessibility และ Responsive Layout
- **ปัญหา:** ใน `src/App.css` เดิมมีตัวอักษรตกบรรทัด reset (`- {` แทน `* {`) ทำให้ `box-sizing: border-box` ไม่ทำงาน โครงสร้างหลักใช้ inline style `gridTemplateColumns: '1fr 360px'` จึงไม่พับคอลัมน์บนมือถือ และฟอร์มหลายช่องขาด `htmlFor`/`id`
- **หลักฐาน:** ตรวจพบ `- {` ใน `src/App.css`, `<title>dreamy-cups</title>` ใน `index.html`, และปุ่ม/ช่องกรอกที่ยังไม่ผูก label ใน `src/App.tsx`
- **ทางเลือก:**
  1. แก้เฉพาะ `- {` แล้วคง inline style เดิมไว้
  2. แยกสไตล์หลักออกมาเป็นคลาสใน `src/App.css` เพิ่ม `@media` breakpoints (`960px`, `600px`), `:focus-visible`, ผูก `htmlFor`/`id`/`required`/`aria-*` และแก้ `<title>` กับ `<meta name="description">` ใน `index.html`
- **การตัดสินใจ:** เลือกวิธีที่ 2 เพื่อให้ง่ายต่อการดูแลและใช้งานได้ดีขึ้นทั้งบนเดสก์ท็อป มือถือ และคีย์บอร์ด รวมถึงลบ `express`/`mongoose` และสคริปต์ `seed` ที่ซ้ำ/พังออกจาก root `package.json`
- **การตรวจสอบ:** รัน `npm run lint` และ `npm run build` ตรวจว่าผ่านโดยไม่มี error จาก TypeScript/Vite และย่อหน้าจอเบราว์เซอร์ทดสอบการพับแถบตะกร้าลงด้านล่างเมื่อหน้าจอแคบกว่า `960px`
- **บทเรียน:** การตรวจ lint, build และอ่านไฟล์ CSS/HTML อย่างละเอียดช่วยให้เจอข้อผิดพลาดเล็กๆ ที่ส่งผลกับ UX ทั้งหน้า