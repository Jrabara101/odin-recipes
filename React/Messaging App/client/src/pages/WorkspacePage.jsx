import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  conversationsApi,
  friendshipsApi,
  messagesApi,
  usersApi,
} from '../api/client';
import { useAuth } from '../context/AuthContext';
import ChatSidebar from '../components/ChatSidebar';
import ChatThread from '../components/ChatThread';
import FriendsPanel from '../components/FriendsPanel';
import ImageLightbox from '../components/ImageLightbox';
import InfoDrawer from '../components/InfoDrawer';
import NavRail from '../components/NavRail';
import NewGroupModal from '../components/NewGroupModal';
import PeoplePanel from '../components/PeoplePanel';
import ProfileModal from '../components/ProfileModal';

const THREAD_POLL_MS = 4000;
const WORKSPACE_POLL_MS = 9000;

export default function WorkspacePage() {
  const { user, logout, updateProfile } = useAuth();

  const [activeTab, setActiveTab] = useState('chats');
  const [conversations, setConversations] = useState([]);
  const [activeConversationId, setActiveConversationId] = useState(null);
  const [messages, setMessages] = useState([]);
  const [friendsData, setFriendsData] = useState({
    friends: [],
    incoming_requests: [],
    outgoing_requests: [],
  });
  const [users, setUsers] = useState([]);

  const [loadingConversations, setLoadingConversations] = useState(true);
  const [loadingMessages, setLoadingMessages] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [mobileThreadOpen, setMobileThreadOpen] = useState(false);
  const [profileModalOpen, setProfileModalOpen] = useState(false);
  const [newGroupModalOpen, setNewGroupModalOpen] = useState(false);
  const [lightboxImage, setLightboxImage] = useState(null);
  const [busyIds, setBusyIds] = useState(() => new Set());

  const activeConversationIdRef = useRef(activeConversationId);
  activeConversationIdRef.current = activeConversationId;

  const activeConversation = useMemo(
    () => conversations.find((c) => c.id === activeConversationId) || null,
    [conversations, activeConversationId]
  );

  const totalUnread = useMemo(
    () => conversations.reduce((sum, c) => sum + (c.unread_count || 0), 0),
    [conversations]
  );

  const fetchWorkspaceData = useCallback(async ({ silent = false } = {}) => {
    if (!silent) setLoadingConversations(true);
    try {
      const [convosRes, friendsRes, usersRes] = await Promise.all([
        conversationsApi.list(),
        friendshipsApi.list(),
        usersApi.list(),
      ]);

      setConversations(convosRes.conversations || []);
      setFriendsData({
        friends: friendsRes.friends || [],
        incoming_requests: friendsRes.incoming_requests || [],
        outgoing_requests: friendsRes.outgoing_requests || [],
      });
      setUsers(usersRes.users || []);

      if (!activeConversationIdRef.current && convosRes.conversations?.length > 0) {
        setActiveConversationId(convosRes.conversations[0].id);
      }
    } catch {
      // Keep current state intact on transient network failure
    } finally {
      if (!silent) setLoadingConversations(false);
    }
  }, []);

  const fetchMessages = useCallback(async (convoId, { silent = false, markRead = true } = {}) => {
    if (!convoId) {
      setMessages([]);
      return;
    }
    if (!silent) setLoadingMessages(true);
    try {
      const res = await messagesApi.list(convoId, { markRead });
      if (activeConversationIdRef.current === convoId) {
        setMessages(res.messages || []);
      }
      if (markRead) {
        setConversations((prev) =>
          prev.map((c) => (c.id === convoId ? { ...c, unread_count: 0 } : c))
        );
      }
    } catch {
      // Ignore transient poll errors
    } finally {
      if (!silent) setLoadingMessages(false);
    }
  }, []);

  // Initial load
  useEffect(() => {
    fetchWorkspaceData();
  }, [fetchWorkspaceData]);

  // Load messages when active conversation changes
  useEffect(() => {
    if (!activeConversationId) {
      setMessages([]);
      return;
    }
    fetchMessages(activeConversationId, { silent: false, markRead: true });
  }, [activeConversationId, fetchMessages]);

  // Lightweight REST polling for active thread
  useEffect(() => {
    if (!activeConversationId) return undefined;
    const timer = window.setInterval(() => {
      if (document.visibilityState === 'hidden') return;
      fetchMessages(activeConversationId, { silent: true, markRead: true });
    }, THREAD_POLL_MS);
    return () => window.clearInterval(timer);
  }, [activeConversationId, fetchMessages]);

  // Lightweight REST polling for conversation list, friends, and online presence
  useEffect(() => {
    const timer = window.setInterval(() => {
      if (document.visibilityState === 'hidden') return;
      fetchWorkspaceData({ silent: true });
    }, WORKSPACE_POLL_MS);
    return () => window.clearInterval(timer);
  }, [fetchWorkspaceData]);

  const runBusyAction = async (id, fn) => {
    setBusyIds((prev) => new Set(prev).add(id));
    try {
      await fn();
      await fetchWorkspaceData({ silent: true });
    } finally {
      setBusyIds((prev) => {
        const next = new Set(prev);
        next.delete(id);
        return next;
      });
    }
  };

  const handleSelectConversation = (convoId) => {
    setActiveConversationId(convoId);
    setMobileThreadOpen(true);
  };

  const handleStartDirectChat = async (recipientId) => {
    const res = await conversationsApi.createDirect(recipientId);
    const convo = res.conversation;
    setConversations((prev) => {
      const exists = prev.some((c) => c.id === convo.id);
      return exists ? prev.map((c) => (c.id === convo.id ? convo : c)) : [convo, ...prev];
    });
    setActiveTab('chats');
    setActiveConversationId(convo.id);
    setMobileThreadOpen(true);
  };

  const handleCreateGroup = async ({ name, description, participantIds }) => {
    const res = await conversationsApi.createGroup({ name, description, participantIds });
    const convo = res.conversation;
    setConversations((prev) => [convo, ...prev]);
    setActiveTab('chats');
    setActiveConversationId(convo.id);
    setMobileThreadOpen(true);
  };

  const handleSendMessage = async ({ body, image }) => {
    if (!activeConversationId) return;
    const res = await messagesApi.send(activeConversationId, { body, image });
    const created = res.message;

    setMessages((prev) => [...prev, created]);
    setConversations((prev) => {
      const updated = prev.map((c) =>
        c.id === activeConversationId
          ? {
              ...c,
              last_message: created,
              last_message_at: created.created_at,
              unread_count: 0,
            }
          : c
      );
      return updated.sort(
        (a, b) => new Date(b.last_message_at).getTime() - new Date(a.last_message_at).getTime()
      );
    });
  };

  const handleDeleteMessage = async (messageId) => {
    if (!activeConversationId) return;
    await messagesApi.remove(activeConversationId, messageId);
    setMessages((prev) => prev.filter((m) => m.id !== messageId));
    fetchWorkspaceData({ silent: true });
  };

  const handleRefresh = async () => {
    setRefreshing(true);
    try {
      await Promise.all([
        fetchWorkspaceData({ silent: true }),
        activeConversationId ? fetchMessages(activeConversationId, { silent: true, markRead: true }) : Promise.resolve(),
      ]);
    } finally {
      setRefreshing(false);
    }
  };

  const handleUpdateGroup = async (convoId, payload) => {
    const res = await conversationsApi.updateGroup(convoId, payload);
    setConversations((prev) => prev.map((c) => (c.id === convoId ? res.conversation : c)));
    await fetchMessages(convoId, { silent: true, markRead: true });
  };

  const handleAddParticipants = async (convoId, userIds) => {
    const res = await conversationsApi.addParticipants(convoId, userIds);
    setConversations((prev) => prev.map((c) => (c.id === convoId ? res.conversation : c)));
    await fetchMessages(convoId, { silent: true, markRead: true });
  };

  const handleLeaveGroup = async (convoId) => {
    await conversationsApi.leave(convoId);
    setDrawerOpen(false);
    setConversations((prev) => {
      const remaining = prev.filter((c) => c.id !== convoId);
      setActiveConversationId(remaining[0]?.id || null);
      return remaining;
    });
  };

  const handleSendFriendRequest = (userId) =>
    runBusyAction(userId, () => friendshipsApi.request(userId));

  const handleAcceptRequest = (friendshipId) =>
    runBusyAction(friendshipId, () => friendshipsApi.accept(friendshipId));

  const handleRemoveFriendship = (friendshipId) =>
    runBusyAction(friendshipId, () => friendshipsApi.remove(friendshipId));

  const handleSaveProfile = async (updates) => {
    await updateProfile(updates);
    await fetchWorkspaceData({ silent: true });
  };

  return (
    <div className={`workspace-shell${mobileThreadOpen ? ' mobile-thread-open' : ''}`}>
      <NavRail
        user={user}
        activeTab={activeTab}
        onSelectTab={(tab) => {
          setActiveTab(tab);
          setMobileThreadOpen(false);
        }}
        unreadCount={totalUnread}
        pendingRequestsCount={friendsData.incoming_requests.length}
        onOpenProfile={() => setProfileModalOpen(true)}
        onLogout={logout}
      />

      {activeTab === 'chats' && (
        <ChatSidebar
          currentUser={user}
          conversations={conversations}
          friends={friendsData.friends}
          activeConversationId={activeConversationId}
          onSelectConversation={handleSelectConversation}
          onStartDirectChat={handleStartDirectChat}
          onOpenNewGroup={() => setNewGroupModalOpen(true)}
          loading={loadingConversations}
        />
      )}

      {activeTab === 'friends' && (
        <FriendsPanel
          friends={friendsData.friends}
          incomingRequests={friendsData.incoming_requests}
          outgoingRequests={friendsData.outgoing_requests}
          onAcceptRequest={handleAcceptRequest}
          onRemoveFriendship={handleRemoveFriendship}
          onStartDirectChat={handleStartDirectChat}
          onSwitchToPeople={() => setActiveTab('people')}
          busyIds={busyIds}
        />
      )}

      {activeTab === 'people' && (
        <PeoplePanel
          users={users}
          onStartDirectChat={handleStartDirectChat}
          onSendFriendRequest={handleSendFriendRequest}
          onAcceptRequest={handleAcceptRequest}
          onRemoveFriendship={handleRemoveFriendship}
          busyIds={busyIds}
        />
      )}

      <ChatThread
        conversation={activeConversation}
        messages={messages}
        currentUser={user}
        loadingMessages={loadingMessages}
        refreshing={refreshing}
        drawerOpen={drawerOpen}
        onToggleDrawer={() => setDrawerOpen((prev) => !prev)}
        onRefresh={handleRefresh}
        onSendMessage={handleSendMessage}
        onDeleteMessage={handleDeleteMessage}
        onOpenLightbox={setLightboxImage}
        onMobileBack={() => setMobileThreadOpen(false)}
      />

      {drawerOpen && activeConversation && (
        <InfoDrawer
          conversation={activeConversation}
          messages={messages}
          allUsers={users}
          currentUser={user}
          onClose={() => setDrawerOpen(false)}
          onOpenLightbox={setLightboxImage}
          onUpdateGroup={handleUpdateGroup}
          onAddParticipants={handleAddParticipants}
          onLeaveGroup={handleLeaveGroup}
          onSendFriendRequest={handleSendFriendRequest}
          onAcceptRequest={handleAcceptRequest}
          onRemoveFriendship={handleRemoveFriendship}
          onStartDirectChat={handleStartDirectChat}
        />
      )}

      <NewGroupModal
        isOpen={newGroupModalOpen}
        users={users}
        onClose={() => setNewGroupModalOpen(false)}
        onCreateGroup={handleCreateGroup}
      />

      <ProfileModal
        isOpen={profileModalOpen}
        user={user}
        onClose={() => setProfileModalOpen(false)}
        onSave={handleSaveProfile}
      />

      <ImageLightbox image={lightboxImage} onClose={() => setLightboxImage(null)} />
    </div>
  );
}
