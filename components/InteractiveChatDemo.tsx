'use client';
import { useState } from 'react';

interface ChatMessage {
  id: number;
  type: 'bot' | 'user' | 'system';
  text: string;
}

export default function InteractiveChatDemo() {
  const [messages, setMessages] = useState<ChatMessage[]>([
    {
      id: 1,
      type: 'bot',
      text: 'Hi Aarav! 👋 Your card ending 4321 for StreamFlow Premium (₹999) expires in 3 days. Tap below to update your payment method securely right here in chat!'
    }
  ]);

  const [activeStep, setActiveStep] = useState<number>(1);
  const [reasoning, setReasoning] = useState<string>(
    'Card ending 4321 marked high risk due to card expiry. Prompting in WhatsApp yields 3.5x higher conversion than sending customer to merchant web portal.'
  );
  const [isDone, setIsDone] = useState(false);

  const handleUpdate = async () => {
    if (isDone) return;
    setIsDone(true);

    // Step 1: User reply
    setMessages(prev => [...prev, { id: Date.now(), type: 'user', text: '💳 Update Card Now' }]);
    setActiveStep(2);

    await new Promise(r => setTimeout(r, 1000));
    setMessages(prev => [...prev, { id: Date.now(), type: 'bot', text: '🔒 Opening secure Razorpay Card Vault form in-chat...' }]);
    setActiveStep(3);

    await new Promise(r => setTimeout(r, 1200));
    setMessages(prev => [...prev, { id: Date.now(), type: 'system', text: '✅ Card tokenized (tok_8f92a10) via RBI-compliant vault' }]);
    setActiveStep(4);

    await new Promise(r => setTimeout(r, 1200));
    setMessages(prev => [...prev, { id: Date.now(), type: 'bot', text: 'Retrying charge of ₹999 on new token...' }]);

    await new Promise(r => setTimeout(r, 1200));
    setMessages(prev => [...prev, { id: Date.now(), type: 'system', text: '✅ Charge ₹999 Successful! Subscription Active 🎉' }]);
    setMessages(prev => [...prev, { id: Date.now(), type: 'bot', text: 'Your subscription is active with zero app/website hop needed. Have a great day!' }]);

    setReasoning(
      '✅ Closed-Loop Recovery Successful! Card update tokenized directly inside chat. Immediate charge retry succeeded. Total time: 4.6 seconds. Drop-off avoided!'
    );
  };

  return (
    <section className="section alt-bg" id="demo">
      <div className="section-container">
        <div className="section-header">
          <span className="section-badge">INTERACTIVE DEMO</span>
          <h2 className="section-title">Experience Card Update in Chat</h2>
          <p className="section-subtitle">Test how customers update payment details in WhatsApp without leaving the conversation thread.</p>
        </div>

        <div className="demo-grid">
          {/* WhatsApp Phone Mockup */}
          <div className="phone-mockup">
            <div className="phone-header">
              <div className="speaker"></div>
              <div className="contact-info">
                <div className="avatar">R</div>
                <div>
                  <div className="contact-name">Razorpay Subscription Bot</div>
                  <div className="contact-status">Verified Business • Online</div>
                </div>
              </div>
            </div>

            <div className="chat-messages">
              <div className="chat-time-divider">Today</div>
              {messages.map(m => (
                <div key={m.id} className={`chat-msg ${m.type}`}>
                  {m.text}
                </div>
              ))}
            </div>

            <div className="chat-quick-actions">
              <button
                className="chat-action-btn"
                onClick={handleUpdate}
                disabled={isDone}
              >
                {isDone ? '✅ Card Updated' : '💳 Update Card Now'}
              </button>
            </div>
          </div>

          {/* Flow Inspector */}
          <div className="flow-inspector glass-card">
            <h3>Agent Flow State Inspector</h3>
            <p>Watch how the CardUpdateAgent manages session state, RBI tokenization, and immediate retries behind the scenes.</p>

            <div className="flow-steps">
              <div className={`flow-step-item ${activeStep >= 1 ? (activeStep > 1 ? 'done' : 'active') : ''}`}>
                <div className="step-num">1</div>
                <div className="step-content">
                  <strong>Session Initiated</strong>
                  <span>Generated secure tokenized session token sess_8f29d10</span>
                </div>
              </div>

              <div className={`flow-step-item ${activeStep >= 2 ? (activeStep > 2 ? 'done' : 'active') : ''}`}>
                <div className="step-num">2</div>
                <div className="step-content">
                  <strong>Customer Authenticated</strong>
                  <span>Verified phone number + session OTP</span>
                </div>
              </div>

              <div className={`flow-step-item ${activeStep >= 3 ? (activeStep > 3 ? 'done' : 'active') : ''}`}>
                <div className="step-num">3</div>
                <div className="step-content">
                  <strong>Vault Tokenization</strong>
                  <span>Card converted to RBI-compliant network token via Razorpay</span>
                </div>
              </div>

              <div className={`flow-step-item ${activeStep >= 4 ? (activeStep > 4 ? 'done' : 'active') : ''}`}>
                <div className="step-num">4</div>
                <div className="step-content">
                  <strong>Immediate Retry & Save</strong>
                  <span>Charged ₹999 on new token; subscription set to active</span>
                </div>
              </div>
            </div>

            <div className="agent-reasoning-box">
              <div className="reasoning-title">💡 Agent Rationale</div>
              <div className="reasoning-body">{reasoning}</div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
