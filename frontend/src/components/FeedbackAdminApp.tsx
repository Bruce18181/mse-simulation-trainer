// Entry point for the stakeholder feedback-review route (<ApiUrl>/#feedback-admin), checked
// in App.tsx BEFORE the regular app passcode gate -- so viewing feedback never requires, and
// never grants, access to the app itself. Uses its own session (feedbackClient.ts) entirely
// separate from auth.ts's regular app login.
import { useState } from 'react';
import { isReviewAuthed } from '../feedbackClient';
import { FeedbackAdminGate } from './FeedbackAdminGate';
import { FeedbackAdminPanel } from './FeedbackAdminPanel';

export const FeedbackAdminApp = () => {
  const [authed, setAuthed] = useState(isReviewAuthed());
  if (!authed) return <FeedbackAdminGate onSuccess={() => setAuthed(true)} />;
  return <FeedbackAdminPanel onLoggedOut={() => setAuthed(false)} />;
};
