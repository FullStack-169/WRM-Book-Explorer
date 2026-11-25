# Learning Journey Dataset — Dreamy Cups (DTI201)

- **Student:** Werapatra Mongkonnum (6809610170)
- **Project:** Dreamy Cups Coffee Shop Full-Stack Web Application
- **Privacy Note:** เอกสารนี้ไม่มีข้อมูลลับ (API key, password, `.env`, token) และไม่มีข้อมูลส่วนบุคคลอ่อนไหวของผู้อื่น รายการที่ระบุ `rag_ready: true` พร้อมใช้งานเป็นแหล่งข้อมูลสำหรับ RAG

---

## Entry 01
- **id:** LJ-01
- **week:** 2
- **topic:** HTML Semantic & Form Structure
- **problem:** หน้าเว็บสั่งเครื่องดื่มจัดโครงสร้างด้วย `<div>` ทั้งหมด ทำให้อ่านโค้ดยากและฟอร์มไม่รองรับการกด Enter
- **bad_prompt:** "แก้โค้ด HTML ร้านกาแฟให้สวยหน่อย"
- **improved_prompt:** "ช่วยปรับโครงสร้าง HTML ของฟอร์มสั่งกาแฟ Dreamy Cups ให้ใช้ semantic tags (`<main>`, `<section>`, `<form>`, `<label>`) และใส่ attribute `required` เพื่อตรวจข้อมูลเบื้องต้นใน browser"
- **reasoning_steps:** แยกปัญหาว่าไม่ใช่เรื่องสีสันแต่เป็นโครงสร้างเอกสาร จึงเปลี่ยนมาใช้แท็ก `<form>` และผูก `<label htmlFor>` กับ `<input>` เพื่อรองรับ accessibility
- **verification:** ทดลองเปิดใน browser กดปุ่ม Submit โดยไม่กรอกชื่อเมนู ระบบแจ้งเตือนให้กรอกข้อมูลได้จริง
- **outcome:** ฟอร์มทำงานได้ถูกต้องและโค้ดอ่านง่ายขึ้น
- **lesson:** การระบุบริบทและเป้าหมายของแท็กที่ต้องการใน prompt ทำให้ได้โค้ดที่ตรงเกณฑ์วิชามากกว่าขอให้ทำให้สวยเฉยๆ
- **tags:** `html`, `semantic`, `form`, `accessibility`
- **rag_ready:** true

## Entry 02
- **id:** LJ-02
- **week:** 3
- **topic:** Responsive CSS Layout
- **problem:** การ์ดเมนูเครื่องดื่มบนหน้าจอมือถือล้นขอบขวาและข้อความซ้อนกัน
- **bad_prompt:** "ทำไมเว็บในมือถือมันพัง แก้ให้หน่อย"
- **improved_prompt:** "หน้าแสดงรายการเมนูของ Dreamy Cups ใช้ CSS Grid แล้วการ์ดล้นหน้าจอที่ความกว้างต่ำกว่า 480px ช่วยอธิบายวิธีใช้ `grid-template-columns: repeat(auto-fit, minmax(240px, 1fr))` พร้อมวิธีตรวจใน DevTools"
- **reasoning_steps:** ตรวจสอบใน Browser DevTools โหมดมือถือ พบว่ากำหนด `width: 400px` แบบตายตัวไว้ จึงเปลี่ยนเป็น CSS Grid แบบยืดหยุ่น
- **verification:** เปิด DevTools สลับขนาดหน้าจอ 375px, 768px และ 1280px การ์ดเรียงตัวใหม่ได้โดยไม่มี horizontal scroll
- **outcome:** หน้าเว็บแสดงผลได้ทุกขนาดหน้าจอ
- **lesson:** หลีกเลี่ยงการกำหนดความกว้างตายตัว (fixed pixel) ให้กับ container ของการ์ดสินค้า
- **tags:** `css`, `responsive`, `grid`, `ui`
- **rag_ready:** true

## Entry 03
- **id:** LJ-03
- **week:** 6
- **topic:** React State & Controlled Form
- **problem:** พิมพ์ชื่อเมนูหรือเลือกระดับความหวานในฟอร์ม React แล้วค่าไม่เปลี่ยนตามที่พิมพ์
- **bad_prompt:** "input ใน React พิมพ์ไม่ได้"
- **improved_prompt:** "ใน `App.tsx` ของโปรเจกต์ Dreamy Cups ช่อง `<input value={form.name} />` พิมพ์ข้อความไม่ได้ ช่วยชี้จุดที่ขาดใน controlled component และอธิบายการทำงานของ `onChange`"
- **reasoning_steps:** พบว่าผูก `value` กับ state แต่ไม่ได้ใส่ handler `onChange` เพื่ออัปเดต state เมื่อผู้ใช้พิมพ์
- **verification:** เพิ่ม `onChange={(e) => setForm({ ...form, name: e.target.value })}` แล้วลองพิมพ์และดูค่า state ใน React DevTools
- **outcome:** ฟอร์มรับค่าและส่งข้อมูลได้ตามปกติ
- **lesson:** Controlled input ใน React ต้องมีทั้ง `value` และ `onChange` คู่กันเสมอ
- **tags:** `react`, `state`, `typescript`, `form`
- **rag_ready:** true

## Entry 04
- **id:** LJ-04
- **week:** 8
- **topic:** Express API & Input Validation
- **problem:** เมื่อส่ง POST สร้างออเดอร์โดยลืมส่งราคาหรือจำนวน เซิร์ฟเวอร์เกิด crash หรือบันทึกค่า `undefined`
- **bad_prompt:** "ช่วยเขียน API รับออเดอร์ร้านกาแฟให้หน่อย"
- **improved_prompt:** "ช่วยออกแบบฟังก์ชัน validation ใน Express backend สำหรับ `POST /api/orders` ของร้าน Dreamy Cups เพื่อตรวจสอบว่า `menuId` มีค่า และ `quantity` เป็นจำนวนเต็มบวก หากไม่ผ่านให้ตอบกลับ HTTP 422 พร้อม JSON error"
- **reasoning_steps:** ไม่ควรเชื่อข้อมูลที่ส่งมาจากฝั่ง client โดยตรง จึงเพิ่มชั้นตรวจสอบข้อมูลก่อนบันทึกลงฐานข้อมูล
- **verification:** ทดสอบยิง `curl` ส่ง `quantity: 0` และส่ง body ว่าง ได้รับสถานะ `422 Unprocessable Entity` กลับมาตามที่ออกแบบ
- **outcome:** API ปลอดภัยขึ้นและแจ้ง error ชัดเจน
- **lesson:** การตรวจ input validation ฝั่ง backend ช่วยป้องกันข้อมูลเสียและลดบั๊กในฐานข้อมูล
- **tags:** `express`, `api`, `validation`, `http-status`
- **rag_ready:** true

## Entry 05
- **id:** LJ-05
- **week:** 9
- **topic:** ER Diagram & Database Modeling
- **problem:** ไม่แน่ใจว่ารายการสินค้าในคำสั่งซื้อ (Order Items) ควรเก็บเฉพาะราคาปัจจุบันในตารางเมนู หรือเก็บบันทึกราคาตอนซื้อแยกไว้ด้วย
- **bad_prompt:** "ออกแบบฐานข้อมูลร้านกาแฟให้หน่อย"
- **improved_prompt:** "ใน ER Diagram ของร้านกาแฟ Dreamy Cups หากในอนาคตร้านปรับราคา Iced Cocoa จาก 45 บาทเป็น 50 บาท ยอดบิลเก่าของลูกค้าต้องไม่เปลี่ยนตาม ควรออกแบบ field ราคาใน `ORDER_ITEM` อย่างไร"
- **reasoning_steps:** วิเคราะห์ความสัมพันธ์ใน `docs/ER-Diagram.html` พบว่าถ้าอ้างอิงราคาปัจจุบันอย่างเดียว ประวัติยอดขายจะเพี้ยนเมื่อเปลี่ยนราคา จึงเพิ่ม `unitPrice` (snapshot ราคาตอนซื้อ) ในรายการสั่งซื้อ
- **verification:** ทดลองแก้ราคาเมนูในฐานข้อมูล แล้วเปิดดูประวัติคำสั่งซื้อเดิม ยอดรวมเดิมยังคงเท่าเดิม
- **outcome:** โครงสร้างข้อมูลใน ER Diagram รองรับการเปลี่ยนแปลงราคาในอนาคตได้จริง
- **lesson:** ข้อมูลประวัติธุรกรรม (Order/Receipt) ต้องเก็บ snapshot ของราคาและชื่อสินค้า ณ เวลาที่ซื้อเสมอ
- **tags:** `database`, `er-diagram`, `modeling`, `mongodb`
- **rag_ready:** true

## Entry 06
- **id:** LJ-06
- **week:** 10
- **topic:** Frontend-Backend Connection & Vite Proxy
- **problem:** หน้าเว็บ React (port 5173) เรียก API ไปที่ Express (port 3001) แล้วติด CORS error ใน browser
- **bad_prompt:** "ติด CORS แก้ยังไง"
- **improved_prompt:** "Frontend Vite รันที่ `127.0.0.1:5173` เรียก Express API ที่ `127.0.0.1:3001` แล้วติด CORS policy ช่วยเปรียบเทียบการตั้งค่า `server.proxy` ใน `vite.config.ts` กับการใส่ header CORS ใน Express"
- **reasoning_steps:** เลือกตั้งค่า `proxy` สำหรับ `/api` ใน `vite.config.ts` เพื่อให้หน้าเว็บเรียก `/api/...` ได้โดยตรงโดยไม่ต้อง hardcode URL ของ backend
- **verification:** เปิดแท็บ Network ใน DevTools รีเฟรชหน้าเว็บ เห็น `GET /api/...` ตอบกลับ `200 OK`
- **outcome:** ส่วนหน้าและส่วนหลังสื่อสารกันได้ราบรื่น
- **lesson:** การใช้ Vite proxy ช่วยลดปัญหา CORS ระหว่างพัฒนาและทำให้เปลี่ยน port ของ backend ได้ง่าย
- **tags:** `vite`, `proxy`, `cors`, `fullstack`
- **rag_ready:** true

## Entry 07
- **id:** LJ-07
- **week:** 11
- **topic:** Environment Variables & Secret Management
- **problem:** กังวลว่ารหัสผ่านฐานข้อมูลจะหลุดขึ้น GitHub Organization ตอน `git push`
- **bad_prompt:** "ซ่อนรหัสผ่านใน Git ทำไง"
- **improved_prompt:** "ช่วยตรวจสอบขั้นตอนการแยกไฟล์ `.env` ออกจาก `.env.example` ในโฟลเดอร์ `backend/` และคำสั่ง Git สำหรับตรวจให้แน่ใจว่า `.env` ถูก ignore ก่อน commit"
- **reasoning_steps:** สร้าง `.env.example` ที่มีเฉพาะ placeholder ไว้ใน Git และใส่ `.env` ใน `.gitignore`
- **verification:** รัน `git check-ignore backend/.env` และตรวจหน้าเว็บ GitHub Repo พบเฉพาะ `.env.example` ไม่มี `.env`
- **outcome:** ไม่มีข้อมูลลับหลุดขึ้น repository
- **lesson:** ต้องตั้งค่า `.gitignore` และตรวจ `git status` ทุกครั้งก่อน `git add`
- **tags:** `security`, `env`, `git`, `gitignore`
- **rag_ready:** true

## Entry 08
- **id:** LJ-08
- **week:** 15
- **topic:** End-to-End Verification & Documentation
- **problem:** เตรียมส่งโปรเจกต์ให้ผู้สอนรันซ้ำบนเครื่องอื่นได้โดยไม่ติดปัญหา
- **bad_prompt:** "เขียน README ให้หน่อย"
- **improved_prompt:** "ช่วยตรวจรายการที่จำเป็นใน `README.md` ของโปรเจกต์ Full-Stack Dreamy Cups เพื่อให้ผู้สอนสามารถติดตั้งและรันทั้ง frontend และ backend ด้วย `npm run dev` ได้สำเร็จ"
- **reasoning_steps:** ทบทวนขั้นตอนตั้งแต่ `npm install`, การคัดลอก `.env.example` เป็น `.env`, การรัน backend และ frontend แยก terminal
- **verification:** ทดลองทำตามคำสั่งใน `README.md` ทีละบรรทัดตั้งแต่ต้นจนเปิดหน้าเว็บได้
- **outcome:** เอกสารครบถ้วนและรันซ้ำได้จริง
- **lesson:** README ที่ดีต้องเขียนคำสั่งที่ทดสอบรันจริงแล้ว และระบุข้อกำหนดเวอร์ชัน Node.js ชัดเจน
- **tags:** `documentation`, `readme`, `deployment`, `verification`
- **rag_ready:** true
