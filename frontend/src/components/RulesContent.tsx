import './RulesContent.css';

export function RulesContent() {
  return (
    <div className="rules">
      <div className="rules__goal">
        <span className="rules__goal-label">Goal</span>
        <span className="rules__goal-text">Lowest total score wins</span>
      </div>

      <div className="rules__section">
        <div className="rules__section-title">Card values</div>
        <div className="rules__card-table">
          <div className="rules__card-row rules__card-row--header">
            <span>Card</span><span>Value</span>
          </div>
          {[
            { card: 'K', value: '0', highlight: true },
            { card: 'A', value: '1' },
            { card: '2 – 10', value: 'face' },
            { card: 'J, Q', value: '10' },
          ].map(({ card, value, highlight }) => (
            <div key={card} className={`rules__card-row ${highlight ? 'rules__card-row--highlight' : ''}`}>
              <span className="rules__card-name">{card}</span>
              <span className="rules__card-value">{value}</span>
            </div>
          ))}
        </div>
      </div>

      <div className="rules__section">
        <div className="rules__section-title">How to play</div>
        <ol className="rules__list">
          <li>You get 4 cards in a 2×2 grid. Peek at your 2 nearest cards once — <em>remember them</em>.</li>
          <li>On your turn, click a pile to draw a card.</li>
          <li><strong>Face-up pile:</strong> you must replace one of your cards with it.</li>
          <li><strong>Face-down pile:</strong> look at the drawn card privately, then replace one card or discard it.</li>
          <li>Instead of drawing, <strong>tap</strong> to signal the end. Every other player gets one final turn.</li>
        </ol>
      </div>
    </div>
  );
}
