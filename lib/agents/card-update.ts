import { v4 as uuidv4 } from 'uuid';
import { queryOne, run } from '../db';

export type FlowState = 'initiated' | 'authenticated' | 'tokenized' | 'retry_attempted' | 'completed' | 'abandoned';

export interface CardUpdateSession {
  id: string;
  subscriber_id: string;
  subscription_id: string;
  session_token: string;
  state: FlowState;
  old_card_id?: string;
  new_card_id?: string;
  retry_result?: 'success' | 'failed';
  created_at: string;
}

export class CardUpdateStateMachine {
  session: CardUpdateSession;

  constructor(subscriberId: string, subscriptionId: string) {
    this.session = {
      id: uuidv4(),
      subscriber_id: subscriberId,
      subscription_id: subscriptionId,
      session_token: `sess_${uuidv4().replace(/-/g, '').slice(0, 16)}`,
      state: 'initiated',
      created_at: new Date().toISOString()
    };
  }

  transition(nextState: FlowState, payload: Partial<CardUpdateSession> = {}) {
    this.session.state = nextState;
    if (payload.old_card_id) this.session.old_card_id = payload.old_card_id;
    if (payload.new_card_id) this.session.new_card_id = payload.new_card_id;
    if (payload.retry_result) this.session.retry_result = payload.retry_result;
    return this.session;
  }
}

export async function simulateInChatCardUpdate(subscriberId: string, subscriptionId: string) {
  const subscriber = queryOne('SELECT * FROM subscribers WHERE id = ?', [subscriberId]);
  const subscription = queryOne('SELECT * FROM subscriptions WHERE id = ?', [subscriptionId]);
  const currentCard = queryOne('SELECT * FROM payment_methods WHERE subscriber_id = ? AND is_primary = 1', [subscriberId]);

  if (!subscriber || !subscription) {
    throw new Error(`Subscriber ${subscriberId} or Subscription ${subscriptionId} not found.`);
  }

  const sm = new CardUpdateStateMachine(subscriberId, subscriptionId);
  sm.transition('authenticated', { old_card_id: currentCard?.id });

  // Tokenize new card via Razorpay Vault (zero raw PAN transit)
  const newCardId = uuidv4();
  const newTokenId = `tok_${uuidv4().replace(/-/g, '').slice(0, 16)}`;

  run(`INSERT INTO payment_methods (id, subscriber_id, card_last4, card_expiry_month, card_expiry_year, token_id, is_primary)
       VALUES (?, ?, ?, ?, ?, ?, 1)`, [
    newCardId, subscriberId, '8899', 12, 2028, newTokenId
  ]);

  sm.transition('tokenized', { new_card_id: newCardId });

  // Immediate Retry Trigger
  const retrySuccess = Math.random() > 0.15;
  sm.transition('retry_attempted', { retry_result: retrySuccess ? 'success' : 'failed' });

  if (retrySuccess) {
    sm.transition('completed');
    run(`UPDATE subscriptions SET status = 'active' WHERE id = ?`, [subscriptionId]);
    run(`INSERT INTO payment_attempts (id, subscription_id, attempted_at, status, failure_reason, retry_count)
         VALUES (?, ?, ?, ?, ?, 1)`, [
      uuidv4(), subscriptionId, new Date().toISOString(), 'success', null
    ]);
  } else {
    sm.transition('abandoned');
  }

  // Log agent action event
  run(`INSERT INTO agent_events (id, agent_name, subscriber_id, event_type, payload, created_at)
       VALUES (?, ?, ?, ?, ?, ?)`, [
    uuidv4(), 'card_update', subscriberId,
    retrySuccess ? 'card_updated_successfully' : 'retry_failed',
    JSON.stringify({
      session_token: sm.session.session_token,
      retry_result: sm.session.retry_result,
      new_token_id: newTokenId
    }),
    new Date().toISOString()
  ]);

  return sm.session;
}
