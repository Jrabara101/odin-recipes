import { useEffect, useRef } from 'react';
import {
  ArrowLeft,
  Info,
  MessageSquare,
  RefreshCw,
  Trash2,
} from 'lucide-react';
import { resolveAssetUrl } from '../api/client';
import {
  formatDateDivider,
  formatMessageTime,
  formatPresenceLabel,
} from '../utils/formatters';
import Avatar from './Avatar';
import MessageComposer from './MessageComposer';

export default function ChatThread({
  conversation,
  messages,
  currentUser,
  loadingMessages,
  refreshing,
  drawerOpen,
  onToggleDrawer,
  onRefresh,
  onSendMessage,
  onDeleteMessage,
  onOpenLightbox,
  onMobileBack,
}) {
  const bottomRef = useRef(null);
  const prevCountRef = useRef(0);
  const prevConvoIdRef = useRef(null);

  useEffect(() => {
    const convoChanged = prevConvoIdRef.current !== conversation?.id;
    const messageAdded = messages.length > prevCountRef.current;

    if (convoChanged || messageAdded) {
      bottomRef.current?.scrollIntoView({ behavior: convoChanged ? 'auto' : 'smooth' });
    }

    prevConvoIdRef.current = conversation?.id;
    prevCountRef.current = messages.length;
  }, [conversation?.id, messages.length]);

  if (!conversation) {
    return (
      <main className="chat-stage">
        <div className="chat-empty-state">
          <div className="chat-empty-icon">
            <MessageSquare size={28} />
          </div>
          <h2>Pick a conversation to begin</h2>
          <p>
            Select a thread on the left, message an online friend directly, or create a new group chat to share updates and images.
          </p>
        </div>
      </main>
    );
  }

  const onlineParticipants = conversation.participants.filter((p) => p.is_online).length;
  const dmPartner = conversation.other_user;

  return (
    <main className="chat-stage">
      <header className="chat-header">
        <div className="chat-header-left">
          <button
            type="button"
            className="icon-btn mobile-back-btn"
            onClick={onMobileBack}
            aria-label="Back to conversations"
          >
            <ArrowLeft size={19} />
          </button>

          {conversation.is_group ? (
            <Avatar name={conversation.name} color="#334155" size={40} />
          ) : (
            <Avatar user={dmPartner} size={40} showPresence />
          )}

          <div className="chat-header-text">
            <h2 className="chat-header-title">{conversation.name}</h2>
            <p className="chat-header-sub">
              {conversation.is_group ? (
                <>
                  <span>{conversation.participants.length} members</span>
                  <span>·</span>
                  <span className="status-pill-dot online" />
                  <span>{onlineParticipants} online</span>
                </>
              ) : (
                <>
                  <span className={`status-pill-dot ${dmPartner?.effective_status || 'offline'}`} />
                  <span>{formatPresenceLabel(dmPartner)}</span>
                  {dmPartner?.status_message && (
                    <>
                      <span>·</span>
                      <span>{dmPartner.status_message}</span>
                    </>
                  )}
                </>
              )}
            </p>
          </div>
        </div>

        <div className="chat-header-actions">
          <button
            type="button"
            className="icon-btn"
            onClick={onRefresh}
            disabled={refreshing}
            aria-label="Refresh messages"
            title="Check for new messages"
          >
            <RefreshCw size={17} className={refreshing ? 'spin' : ''} />
          </button>

          <button
            type="button"
            className={`icon-btn${drawerOpen ? ' active' : ''}`}
            onClick={onToggleDrawer}
            aria-label={drawerOpen ? 'Close conversation details' : 'Open conversation details'}
            title="Conversation details & media"
          >
            <Info size={18} />
          </button>
        </div>
      </header>

      <div className="message-feed" aria-live="polite">
        {loadingMessages && messages.length === 0 ? (
          <div className="sidebar-empty">Loading messages...</div>
        ) : messages.length === 0 ? (
          <div className="sidebar-empty">
            <p style={{ margin: 0 }}>
              This is the start of your conversation with <strong>{conversation.name}</strong>. Say hello!
            </p>
          </div>
        ) : (
          messages.map((msg, idx) => {
            const prev = messages[idx - 1];
            const dateLabel = formatDateDivider(msg.created_at);
            const prevDateLabel = prev ? formatDateDivider(prev.created_at) : null;
            const showDate = dateLabel !== prevDateLabel;

            if (msg.message_type === 'system') {
              return (
                <div key={msg.id} style={{ display: 'contents' }}>
                  {showDate && (
                    <div className="date-divider">
                      <span>{dateLabel}</span>
                    </div>
                  )}
                  <div className="system-message">{msg.body}</div>
                </div>
              );
            }

            const isOwn = msg.sender_id === currentUser?.id;
            const groupedWithPrev =
              !showDate &&
              prev &&
              prev.message_type !== 'system' &&
              prev.sender_id === msg.sender_id &&
              new Date(msg.created_at) - new Date(prev.created_at) < 5 * 60 * 1000;

            const next = messages[idx + 1];
            const isLastInGroup =
              !next ||
              next.message_type === 'system' ||
              next.sender_id !== msg.sender_id ||
              new Date(next.created_at) - new Date(msg.created_at) >= 5 * 60 * 1000;

            return (
              <div key={msg.id} style={{ display: 'contents' }}>
                {showDate && (
                  <div className="date-divider">
                    <span>{dateLabel}</span>
                  </div>
                )}

                <div className={`message-row ${isOwn ? 'own' : 'other'}${groupedWithPrev ? ' grouped' : ''}`}>
                  {!isOwn && (
                    <div className="message-avatar-slot">
                      {isLastInGroup && <Avatar user={msg.sender} size={32} />}
                    </div>
                  )}

                  <div className="message-content-col">
                    {!isOwn && conversation.is_group && !groupedWithPrev && (
                      <span className="message-sender-label">{msg.sender?.display_name}</span>
                    )}

                    <div className="message-bubble-wrap">
                      <div className={`message-bubble${msg.image_url ? ' has-image' : ''}`}>
                        {msg.image_url && (
                          <button
                            type="button"
                            className="message-image-btn"
                            onClick={() =>
                              onOpenLightbox({
                                url: msg.image_url,
                                caption: msg.body,
                                filename: msg.image_filename,
                              })
                            }
                            aria-label={`Open image ${msg.image_filename || 'attachment'}`}
                          >
                            <img src={resolveAssetUrl(msg.image_url)} alt={msg.body || 'Shared image'} />
                          </button>
                        )}

                        {msg.body && (
                          <div className={msg.image_url ? 'message-caption' : ''}>{msg.body}</div>
                        )}
                      </div>

                      {isOwn && (
                        <button
                          type="button"
                          className="message-delete-btn"
                          onClick={() => onDeleteMessage(msg.id)}
                          aria-label="Delete message"
                          title="Delete message"
                        >
                          <Trash2 size={14} />
                        </button>
                      )}
                    </div>

                    {isLastInGroup && (
                      <span className="message-time">{formatMessageTime(msg.created_at)}</span>
                    )}
                  </div>
                </div>
              </div>
            );
          })
        )}
        <div ref={bottomRef} />
      </div>

      <MessageComposer onSend={onSendMessage} />
    </main>
  );
}
