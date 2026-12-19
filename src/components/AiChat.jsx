import React from 'react';
import { useAuth } from '../contexts/AuthContext';
import AiChatPage from './ai/AiChatPage';

/** Route entry for /ai (see App.jsx). The page itself lives in ./ai. */
export default function AiChat() {
  const { user } = useAuth();
  // Drop active streams, in-memory keys and conversation state when the account changes.
  return <AiChatPage key={user?.username} />;
}
