import './App.css';

const coffeeMenu = [
  { id: 'm1', name: 'Cozy Caramel Macchiato ☕', price: '$4.50', desc: 'Warm espresso with a rich caramel drizzle. Perfect for a chilly day.' },
  { id: 'm2', name: 'Matcha Red Bean Latte 🍵', price: '$5.00', desc: 'Premium Uji matcha blended with creamy milk and sweet azuki beans.' },
  { id: 'm3', name: 'Twilight Peach Tea 🍑', price: '$3.75', desc: 'Refreshing iced tea with sweet peach slices and a sunset-colored gradient.' },
];

export default function App() {
  return (
    <main className="cafe-container">
      <header className="header">
        <h1>Werapatra Dreamy Cups ✨</h1>
      
      </header>

      <section>
        <h2 className="section-title">Today's Specials</h2>
        <div className="menu-grid">
          {coffeeMenu.map(menu => (
            <article key={menu.id} className="menu-card">
              <h3>{menu.name}</h3>
              <div className="price">{menu.price}</div>
              <p>{menu.desc}</p>
            </article>
          ))}
        </div>
      </section>

      <section className="order-section">
        <h2>Ready to Order?</h2>
        <p>Pick your favorite drink and find a cozy seat. (Order form coming soon!)</p>
      </section>
    </main>
  );
}