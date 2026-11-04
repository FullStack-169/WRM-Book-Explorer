// ==========================================
// 1. ฟังก์ชันตัวกลางสำหรับเรียก API (Checkpoint 3)
// ==========================================
async function requestJson(url, options = {}) {
  const response = await fetch(url, options);
  const responseText = await response.text();
  const isJson = response.headers.get("content-type")?.includes("application/json");
  const body = responseText && isJson ? JSON.parse(responseText) : responseText || null;

  if (!response.ok) {
    const error = new Error(body?.title ?? `HTTP ${response.status}`);
    error.status = response.status;
    error.body = body;
    throw error;
  }
  return body;
}

// ==========================================
// 2. ส่วนแสดงข้อมูลอุทยาน (Checkpoint 4)
// ==========================================
async function loadParks(stateCode, limit) {
  const statusEl = document.querySelector("#park-status");
  const listEl = document.querySelector("#park-list");

  statusEl.textContent = "กำลังโหลดข้อมูล...";
  statusEl.style.color = "#334155";
  listEl.innerHTML = ""; 

  try {
    const result = await requestJson(`/api/parks?stateCode=${stateCode}&limit=${limit}`);
    renderParks(result.data);

    if (result.data.length === 0) {
      statusEl.textContent = "ไม่พบข้อมูลอุทยาน (Empty State)";
      statusEl.style.color = "#e75480";
    } else {
      const rateLimit = result.meta?.rateLimitRemaining ?? 'N/A';
      statusEl.textContent = `โหลดสำเร็จ! พบ ${result.data.length} รายการ (Rate Limit: ${rateLimit})`;
      statusEl.style.color = "#7b9e7b";
    }
  } catch (error) {
    statusEl.textContent = `เกิดข้อผิดพลาด: ${error.message}`;
    statusEl.style.color = "red";
  }
}

function renderParks(parks) {
  const listEl = document.querySelector("#park-list");
  listEl.innerHTML = ""; 
  for (const park of parks) {
    const card = document.createElement("div");
    card.className = "park-card";
    card.style.border = "1px solid #cbd5e1";
    card.style.padding = "16px";
    card.style.marginBottom = "10px";

    const title = document.createElement("h3");
    title.textContent = park.fullName;
    title.style.margin = "0 0 8px 0";

    const desc = document.createElement("p");
    desc.textContent = park.description ? park.description : "ไม่มีคำอธิบาย";
    
    card.appendChild(title);
    card.appendChild(desc);
    listEl.appendChild(card);
  }
}

const parkSearchForm = document.querySelector("#park-search");
if (parkSearchForm) {
  parkSearchForm.addEventListener("submit", (event) => {
    event.preventDefault();
    const formData = new FormData(parkSearchForm);
    loadParks(formData.get("stateCode"), formData.get("limit"));
  });
}

// ==========================================
// 3. ส่วน CRUD บันทึกการอ่าน (Checkpoint 5 & 6)
// ==========================================
const noteForm = document.querySelector("#note-form");
const noteStatus = document.querySelector("#note-status");
const noteListEl = document.querySelector("#note-list");
const formError = document.querySelector("#form-error");

// โหลด Note ทั้งหมด (READ)
async function loadNotes() {
  noteStatus.textContent = "กำลังโหลด notes…";
  try {
    const notes = await requestJson("/api/notes");
    noteListEl.innerHTML = "";
    
    for (const note of notes) {
      const li = document.createElement("li");
      li.style.marginBottom = "8px";
      
      const textSpan = document.createElement("span");
      textSpan.textContent = `[${note.parkCode}] ${note.text} `;
      
      // ปุ่มแก้ไข (UPDATE)
      const editBtn = document.createElement("button");
      editBtn.textContent = "แก้ไข";
      editBtn.type = "button";
      editBtn.style.marginRight = "4px";
      editBtn.onclick = () => updateNote(note.id, note.text);
      
      // ปุ่มลบ (DELETE)
      const delBtn = document.createElement("button");
      delBtn.textContent = "ลบ";
      delBtn.type = "button";
      delBtn.onclick = () => deleteNote(note.id);
      
      li.appendChild(textSpan);
      li.appendChild(editBtn);
      li.appendChild(delBtn);
      noteListEl.appendChild(li);
    }
    noteStatus.textContent = `โหลด notes สำเร็จ (${notes.length} รายการ)`;
  } catch (error) {
    noteStatus.textContent = `โหลด notes ไม่สำเร็จ: ${error.message}`;
  }
}

// สร้าง Note ใหม่ (CREATE)
if (noteForm) {
  noteForm.addEventListener("submit", async (event) => {
    event.preventDefault();
    formError.textContent = ""; 
    noteStatus.textContent = "กำลังบันทึก...";
    
    const formData = new FormData(noteForm);
    const parkCode = formData.get("parkCode");
    const text = formData.get("text").trim();
    const parkName = noteForm.querySelector(`option[value="${parkCode}"]`).textContent;

    try {
      await requestJson("/api/notes", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ parkCode, parkName, text })
      });
      noteForm.reset();
      loadNotes(); // โหลดใหม่หลังบันทึกเสร็จ
    } catch (error) {
      formError.textContent = `เกิดข้อผิดพลาด: ${error.message}`;
      noteStatus.textContent = "บันทึกล้มเหลว";
    }
  });
}

// อัปเดต Note (UPDATE)
async function updateNote(noteId, oldText) {
  const newText = prompt("แก้ไขบันทึก (ต้องเกิน 10 ตัวอักษร):", oldText);
  if (!newText || newText === oldText) return;

  try {
    await requestJson(`/api/notes/${encodeURIComponent(noteId)}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ text: newText })
    });
    loadNotes(); // รีเฟรชรายการ
  } catch (error) {
    alert("แก้ไขไม่สำเร็จ: " + error.message);
  }
}

// ลบ Note (DELETE)
async function deleteNote(noteId) {
  if (!confirm("ต้องการลบ Note นี้ใช่หรือไม่?")) return;
  try {
    await requestJson(`/api/notes/${encodeURIComponent(noteId)}`, {
      method: "DELETE"
    });
    loadNotes(); // รีเฟรชรายการ
  } catch (error) {
    alert("ลบไม่สำเร็จ: " + error.message);
  }
}

// ปุ่ม Reload Notes
document.querySelector("#reload-notes").addEventListener("click", loadNotes);

// โหลดข้อมูลอัตโนมัติเมื่อเปิดหน้าเว็บ
loadNotes();