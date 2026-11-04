### Lab 04 - Test Cases สำหรับ Reading Note Form
| Case | Input | Expected |
| :--- | :--- | :--- |
| 1. ไม่มีชื่อหนังสือ | ชื่อ: "" (เว้นว่าง) | แสดงข้อความ error "กรุณากรอกชื่อหนังสืออย่างน้อย 3 ตัวอักษร" |
| 2. ชื่อสั้นเกินไป | ชื่อ: "JS" | แสดงข้อความ error "กรุณากรอกชื่อหนังสืออย่างน้อย 3 ตัวอักษร" |
| 3. note สั้นเกินไป | ชื่อ: "React", Note: "ดี" | แสดงข้อความ error "กรุณาเขียนบันทึกอย่างน้อย 10 ตัวอักษร" |
| 4. ข้อมูลถูกต้อง | ชื่อ: "React", Note: "หนังสือดีมากเลยยย" | ฟอร์มล้างค่าว่างเปล่า และมีรายการเพิ่มลงใน list ด้านล่าง |
| 5. submit สองครั้ง | ใส่ข้อมูลถูก 2 รอบ | ใน list ด้านล่างจะมีรายการหนังสือโผล่มา 2 รายการ |
### Lab 05 - Checkpoint 1: Asynchronous Trace
**Prediction (ทำนายก่อนกด):**
คาดว่าลำดับการพิมพ์จะออกเป็น 1 → 2 → 3 → 4 → 5

**Evidence (ผลที่ได้จริง):**
1 synchronous start
2 synchronous end
3 Promise microtask
4 timer task
5 continuation after await

**คำอธิบาย:**
- เลข 1 และ 2 เป็น Synchronous ทำงานทันทีจน Call stack ว่าง
- เลข 3 เป็น callback ของ `.then()` จะไปรอคิวใน Microtask queue ซึ่งเร็วกว่า
- เลข 4 เป็น `setTimeout` ถึงแม้จะเป็น 0ms แต่จัดเป็น Task (Macrotask) จึงต้องรอให้ Microtask ทำงานเสร็จก่อน
- เลข 5 มี `await` บล็อกไว้ จึงทำงานหลังสุด