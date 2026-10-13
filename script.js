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
  event.preventDefault(); 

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

const bookContainer = document.querySelector("#book-container");

async function loadBooks() {
  try {
  
    bookContainer.innerHTML = '<p id="loading-msg">กำลังโหลดข้อมูลหนังสือ...</p>';

  
    const response = await fetch("./data/books.json");

    if (!response.ok) {
      throw new Error("โหลดข้อมูลหนังสือไม่สำเร็จ");
    }

    const books = await response.json();
    console.log(books); 

  
    bookContainer.innerHTML = ""; 
    books.forEach(book => {
      const article = document.createElement("article");
      article.className = "book-card";
      article.innerHTML = `
        <h3>${book.title}</h3>
        <p><strong>ผู้แต่ง:</strong> ${book.author}</p>
        <p><strong>หัวข้อที่เกี่ยวข้อง:</strong> ${book.topic.join(", ")}</p>
        <p>${book.summary}</p>
      `;
      bookContainer.appendChild(article);
    });

  } catch (error) {
    console.error(error);
   
    bookContainer.innerHTML = `<p style="color: red;">เกิดข้อผิดพลาด: ${error.message}</p>`;
  }
}

loadBooks();