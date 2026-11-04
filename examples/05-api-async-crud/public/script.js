const form = document.querySelector("form");
const errorBox = document.querySelector("#form-error");
const noteList = document.querySelector("#note-list");
const notes = [];

function renderNotes() {
  noteList.innerHTML = "";
  for (const note of notes) {
    const item = document.createElement("li");
    item.textContent = `${note.bookTitle}: ${note.text}`;
    noteList.appendChild(item);
  }
}

form.addEventListener("submit", (event) => {
  event.preventDefault(); // หยุดการ reload หน้า

  const formData = new FormData(form);
  const bookTitle = String(formData.get("bookTitle") || "").trim(); 
  const text = String(formData.get("note") || "").trim();


  if (bookTitle.length < 3) {
    errorBox.textContent = "กรุณากรอกชื่อหนังสืออย่างน้อย 3 ตัวอักษร";
    return;
  }
  if (text.length < 10) {
    errorBox.textContent = "กรุณาเขียนบันทึกอย่างน้อย 10 ตัวอักษร";
    return;
  }
  notes.push({
    id: crypto.randomUUID(),
    bookTitle,
    text,
    createdAt: new Date().toISOString(),
  });

 
  errorBox.textContent = "";
  form.reset();
  renderNotes();
});