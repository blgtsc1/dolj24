'use client';

import React, { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import {
  Ban,
  ExternalLink,
  Flag,
  Lock,
  MessageSquare,
  MessagesSquare,
  Pin,
  RefreshCw,
  ShieldAlert,
  Trash2,
  Unlock,
  VolumeX,
} from 'lucide-react';
import { adminFetch } from '@/src/lib/adminFetch';
import {
  CHAT_ROOMS,
  FORUM_CATEGORIES,
  type ChatMessageRecord,
  type ChatPinnedMessage,
  type ChatReportRecord,
  type ChatRoomId,
  type ForumTopicDetail,
  type ModeratedUserRecord,
  type OnlineUserItem,
} from '@/src/lib/communityShared';

interface AdminCommunityManagerProps {
  showToast: (type: 'ok' | 'err', text: string) => void;
}

export function AdminCommunityManager({ showToast }: AdminCommunityManagerProps) {
  const [subTab, setSubTab] = useState<'chat' | 'forum'>('chat');
  const [loading, setLoading] = useState(true);

  // Chat state
  const [pinRoom, setPinRoom] = useState<ChatRoomId>('general');
  const [pinText, setPinText] = useState('');
  const [pinnedByRoom, setPinnedByRoom] = useState<Partial<Record<ChatRoomId, ChatPinnedMessage | null>>>({});
  const [recentMessages, setRecentMessages] = useState<ChatMessageRecord[]>([]);
  const [chatReports, setChatReports] = useState<ChatReportRecord[]>([]);
  const [moderatedUsers, setModeratedUsers] = useState<ModeratedUserRecord[]>([]);
  const [onlineUsers, setOnlineUsers] = useState<OnlineUserItem[]>([]);

  // Forum state
  const [topics, setTopics] = useState<ForumTopicDetail[]>([]);
  const [expandedTopicId, setExpandedTopicId] = useState<string | null>(null);

  const loadAll = useCallback(async () => {
    setLoading(true);
    try {
      const [chatRes, forumRes] = await Promise.all([
        adminFetch('/api/community/chat?admin=1').then((r) => (r.ok ? r.json() : null)),
        adminFetch('/api/community/forum?admin=1').then((r) => (r.ok ? r.json() : null)),
      ]);
      if (chatRes) {
        setPinnedByRoom(chatRes.pinnedByRoom || {});
        setRecentMessages(chatRes.recentMessages || []);
        setChatReports(chatRes.reports || []);
        setModeratedUsers(chatRes.moderatedUsers || []);
        setOnlineUsers(chatRes.onlineUsers || []);
      }
      if (forumRes?.topics) {
        setTopics(forumRes.topics);
      }
    } catch {
      showToast('err', 'Nu am putut încărca datele de moderare comunitate.');
    } finally {
      setLoading(false);
    }
  }, [showToast]);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  useEffect(() => {
    setPinText(pinnedByRoom[pinRoom]?.text || '');
  }, [pinRoom, pinnedByRoom]);

  const handleSavePin = async (clear = false) => {
    const res = await adminFetch('/api/community/chat', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        action: 'pin',
        room: pinRoom,
        text: clear ? null : pinText.trim(),
      }),
    });
    if (!res.ok) {
      showToast('err', 'Nu am putut actualiza mesajul fixat.');
      return;
    }
    showToast('ok', clear ? 'Mesajul fixat a fost eliminat.' : 'Mesaj fixat actualizat pe chat.');
    await loadAll();
  };

  const handleDeleteChatMsg = async (id: string) => {
    const res = await adminFetch(`/api/community/chat?id=${encodeURIComponent(id)}`, {
      method: 'DELETE',
    });
    if (!res.ok) {
      showToast('err', 'Nu am putut șterge mesajul.');
      return;
    }
    showToast('ok', 'Mesaj șters de pe chat.');
    await loadAll();
  };

  const handleModerateUser = async (
    uid: string,
    name: string,
    modAction: 'mute' | 'ban' | 'unban'
  ) => {
    const res = await adminFetch('/api/community/chat', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        action: 'moderateUser',
        uid,
        name,
        modAction,
        hours: 24,
      }),
    });
    if (!res.ok) {
      showToast('err', 'Nu am putut aplica sancțiunea.');
      return;
    }
    showToast(
      'ok',
      modAction === 'unban'
        ? `Restricția pentru ${name} a fost ridicată.`
        : modAction === 'ban'
        ? `Utilizatorul ${name} a fost blocat (ban).`
        : `Utilizatorul ${name} a primit mute 24h.`
    );
    await loadAll();
  };

  const handleDismissReport = async (reportId: string) => {
    const res = await adminFetch('/api/community/chat', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'dismissReport', reportId }),
    });
    if (res.ok) {
      showToast('ok', 'Raportare rezolvată.');
      await loadAll();
    }
  };

  const handleForumPatch = async (
    topicId: string,
    patch: { pinned?: boolean; locked?: boolean; deleteReplyId?: string },
    msg: string
  ) => {
    const res = await adminFetch(`/api/community/forum/${topicId}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(patch),
    });
    if (!res.ok) {
      showToast('err', 'Nu am putut actualiza subiectul de forum.');
      return;
    }
    showToast('ok', msg);
    await loadAll();
  };

  const handleDeleteTopic = async (topic: ForumTopicDetail) => {
    if (!window.confirm(`Ștergi definitiv subiectul „${topic.title}”?`)) return;
    const res = await adminFetch(`/api/community/forum/${topic.id}`, { method: 'DELETE' });
    if (res.ok) {
      showToast('ok', 'Subiect șters din forum.');
      await loadAll();
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-editorial text-2xl font-bold inline-flex items-center gap-2">
            <MessagesSquare className="w-5 h-5 text-[var(--accent)]" />
            Moderare Chat Live &amp; Forum
          </h1>
          <p className="text-xs text-[var(--text-muted)]">
            Fixează mesaje, șterge conținut, aplică mute/ban utilizatorilor și moderează subiectele de forum.
          </p>
        </div>
        <button
          type="button"
          onClick={loadAll}
          disabled={loading}
          className="px-3.5 py-2 text-xs font-semibold border border-[var(--border-hairline)] bg-[var(--bg-surface)] hover:border-[var(--accent)] inline-flex items-center gap-1.5 cursor-pointer"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} /> Reîncarcă
        </button>
      </div>

      {/* Sub-tabs */}
      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          onClick={() => setSubTab('chat')}
          className={`px-4 py-2 text-xs font-bold uppercase border inline-flex items-center gap-1.5 cursor-pointer ${
            subTab === 'chat'
              ? 'border-[var(--accent)] bg-[var(--accent)] text-[var(--accent-contrast)]'
              : 'border-[var(--border-hairline)] bg-[var(--bg-surface)]'
          }`}
        >
          <MessageSquare className="w-3.5 h-3.5" />
          Chat Live ({recentMessages.length} mesaje · {chatReports.length} raportări)
        </button>
        <button
          type="button"
          onClick={() => setSubTab('forum')}
          className={`px-4 py-2 text-xs font-bold uppercase border inline-flex items-center gap-1.5 cursor-pointer ${
            subTab === 'forum'
              ? 'border-[var(--accent)] bg-[var(--accent)] text-[var(--accent-contrast)]'
              : 'border-[var(--border-hairline)] bg-[var(--bg-surface)]'
          }`}
        >
          <MessagesSquare className="w-3.5 h-3.5" />
          Forum Discuții ({topics.length} subiecte)
        </button>
      </div>

      {subTab === 'chat' ? (
        <div className="space-y-5">
          {/* Pinned Message Manager */}
          <section className="border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-5 space-y-3">
            <h2 className="text-sm font-bold uppercase tracking-wider inline-flex items-center gap-1.5">
              <Pin className="w-4 h-4 text-[var(--accent)]" /> Mesaj fixat (Pinned) pe cameră
            </h2>
            <div className="grid grid-cols-1 md:grid-cols-12 gap-3">
              <select
                value={pinRoom}
                onChange={(e) => setPinRoom(e.target.value as ChatRoomId)}
                className="md:col-span-3 px-3 py-2 text-sm bg-[var(--bg-canvas)] border border-[var(--border-hairline)]"
              >
                {CHAT_ROOMS.map((r) => (
                  <option key={r.id} value={r.id}>
                    {r.label}
                  </option>
                ))}
              </select>
              <input
                type="text"
                maxLength={320}
                value={pinText}
                onChange={(e) => setPinText(e.target.value)}
                placeholder="Mesajul fixat afișat sus în camera selectată..."
                className="md:col-span-6 px-3 py-2 text-sm bg-[var(--bg-canvas)] border border-[var(--border-hairline)]"
              />
              <div className="md:col-span-3 flex gap-2">
                <button
                  type="button"
                  onClick={() => handleSavePin(false)}
                  className="flex-1 px-3 py-2 text-xs font-semibold bg-[var(--accent)] text-[var(--accent-contrast)] cursor-pointer"
                >
                  Fixează
                </button>
                <button
                  type="button"
                  onClick={() => handleSavePin(true)}
                  className="px-3 py-2 text-xs border border-[var(--border-hairline)] cursor-pointer"
                >
                  Șterge pin
                </button>
              </div>
            </div>
            <p className="text-[11px] text-[var(--text-muted)]">
              Utilizatori online acum pe chat: <strong>{onlineUsers.length}</strong>
            </p>
          </section>

          {/* Chat Reports */}
          <section className="border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-5 space-y-3">
            <h2 className="text-sm font-bold uppercase tracking-wider inline-flex items-center gap-1.5">
              <Flag className="w-4 h-4 text-[var(--danger)]" /> Raportări mesaje chat ({chatReports.length})
            </h2>
            {chatReports.length === 0 ? (
              <p className="text-xs text-[var(--text-muted)]">Nu există raportări active pe chat.</p>
            ) : (
              <div className="divide-y divide-[var(--border-hairline)] border border-[var(--border-hairline)] bg-[var(--bg-canvas)]">
                {chatReports.map((rep) => (
                  <div key={rep.id} className="p-3 text-xs space-y-1.5">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span>
                        <strong>{rep.messageAuthorName}</strong> (#{rep.room}) · raportat de{' '}
                        {rep.reporterName}
                      </span>
                      <span className="text-[var(--text-muted)]">
                        {rep.createdAt.slice(0, 16).replace('T', ' ')}
                      </span>
                    </div>
                    <p className="text-[var(--text-primary)]">„{rep.messageText}”</p>
                    <p className="text-[var(--danger)]">Motiv: {rep.reason}</p>
                    <div className="flex flex-wrap gap-2 pt-1">
                      <button
                        type="button"
                        onClick={() => handleDeleteChatMsg(rep.messageId)}
                        className="px-2.5 py-1 border border-[var(--danger)] text-[var(--danger)] cursor-pointer"
                      >
                        Șterge mesajul
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          handleModerateUser(rep.messageAuthorUid, rep.messageAuthorName, 'mute')
                        }
                        className="px-2.5 py-1 border border-[var(--warning)] text-[var(--warning)] cursor-pointer"
                      >
                        Mute 24h
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          handleModerateUser(rep.messageAuthorUid, rep.messageAuthorName, 'ban')
                        }
                        className="px-2.5 py-1 bg-[var(--danger)] text-white cursor-pointer"
                      >
                        Ban permanent
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDismissReport(rep.id)}
                        className="px-2.5 py-1 border border-[var(--border-hairline)] cursor-pointer"
                      >
                        Ignoră raportarea
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>

          {/* Muted / Banned Users */}
          <section className="border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-5 space-y-3">
            <h2 className="text-sm font-bold uppercase tracking-wider inline-flex items-center gap-1.5">
              <ShieldAlert className="w-4 h-4 text-[var(--warning)]" /> Utilizatori cu Mute / Ban ({moderatedUsers.length})
            </h2>
            {moderatedUsers.length === 0 ? (
              <p className="text-xs text-[var(--text-muted)]">Niciun utilizator restricționat momentan.</p>
            ) : (
              <div className="divide-y divide-[var(--border-hairline)] border border-[var(--border-hairline)] bg-[var(--bg-canvas)]">
                {moderatedUsers.map((u) => (
                  <div
                    key={u.uid}
                    className="p-3 flex flex-wrap items-center justify-between gap-2 text-xs"
                  >
                    <div>
                      <strong>{u.name}</strong>{' '}
                      <span className="uppercase font-bold text-[var(--danger)]">[{u.type}]</span>
                      {u.until && (
                        <span className="text-[var(--text-muted)]">
                          {' '}
                          până la {u.until.slice(0, 16).replace('T', ' ')}
                        </span>
                      )}
                      <p className="text-[11px] text-[var(--text-muted)]">{u.reason}</p>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleModerateUser(u.uid, u.name, 'unban')}
                      className="px-3 py-1 border border-[var(--success)] text-[var(--success)] font-semibold cursor-pointer"
                    >
                      Deblochează
                    </button>
                  </div>
                ))}
              </div>
            )}
          </section>

          {/* Recent Chat Messages */}
          <section className="border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-5 space-y-3">
            <h2 className="text-sm font-bold uppercase tracking-wider">
              Ultimele mesaje din chat ({recentMessages.length})
            </h2>
            <div className="divide-y divide-[var(--border-hairline)] border border-[var(--border-hairline)] bg-[var(--bg-canvas)] max-h-[460px] overflow-y-auto">
              {recentMessages.map((msg) => (
                <div
                  key={msg.id}
                  className="p-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs"
                >
                  <div className="min-w-0 space-y-0.5">
                    <p className="text-[11px] text-[var(--text-muted)]">
                      <strong className="text-[var(--text-primary)]">{msg.authorName}</strong> · #
                      {msg.room} · {msg.createdAt.slice(0, 16).replace('T', ' ')}
                    </p>
                    <p className="text-sm text-[var(--text-primary)] break-words">{msg.text}</p>
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0">
                    {msg.authorRole !== 'admin' && (
                      <>
                        <button
                          type="button"
                          onClick={() => handleModerateUser(msg.authorUid, msg.authorName, 'mute')}
                          title="Mute 24h"
                          className="p-1.5 border border-[var(--border-hairline)] text-[var(--warning)] cursor-pointer"
                        >
                          <VolumeX className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleModerateUser(msg.authorUid, msg.authorName, 'ban')}
                          title="Ban permanent"
                          className="p-1.5 border border-[var(--border-hairline)] text-[var(--danger)] cursor-pointer"
                        >
                          <Ban className="w-3.5 h-3.5" />
                        </button>
                      </>
                    )}
                    <button
                      type="button"
                      onClick={() => handleDeleteChatMsg(msg.id)}
                      title="Șterge mesaj"
                      className="p-1.5 border border-[var(--border-hairline)] text-[var(--danger)] cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </section>
        </div>
      ) : (
        /* FORUM MODERATION */
        <div className="border border-[var(--border-hairline)] bg-[var(--bg-surface)] divide-y divide-[var(--border-hairline)]">
          {topics.length === 0 ? (
            <p className="p-6 text-sm text-[var(--text-muted)]">Nu există subiecte pe forum.</p>
          ) : (
            topics.map((topic) => {
              const catName =
                FORUM_CATEGORIES.find((c) => c.id === topic.category)?.label || topic.category;
              const expanded = expandedTopicId === topic.id;
              return (
                <div key={topic.id} className="p-4 space-y-3">
                  <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
                    <div className="min-w-0 space-y-1">
                      <div className="flex flex-wrap items-center gap-2 text-xs">
                        <span className="font-semibold text-[var(--accent)]">{catName}</span>
                        {topic.pinned && (
                          <span className="px-1.5 py-0.5 bg-[var(--accent)] text-[var(--accent-contrast)] text-[10px] font-bold uppercase">
                            Fixat
                          </span>
                        )}
                        {topic.locked && (
                          <span className="px-1.5 py-0.5 border border-[var(--warning)] text-[var(--warning)] text-[10px] font-bold uppercase">
                            Blocat
                          </span>
                        )}
                        <span className="text-[var(--text-muted)]">
                          {topic.replies.length} răspunsuri · {topic.views} vizualizări
                        </span>
                      </div>
                      <p className="font-semibold text-sm flex items-center gap-2">
                        <span>{topic.title}</span>
                        <Link
                          href={`/comunitate/forum/${topic.id}`}
                          target="_blank"
                          className="text-[var(--accent)] shrink-0"
                        >
                          <ExternalLink className="w-3.5 h-3.5" />
                        </Link>
                      </p>
                      <p className="text-[11px] text-[var(--text-muted)]">
                        Autor: {topic.authorName} · {topic.createdAt.slice(0, 16).replace('T', ' ')}
                      </p>
                    </div>

                    <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                      <button
                        type="button"
                        onClick={() =>
                          handleForumPatch(
                            topic.id,
                            { pinned: !topic.pinned },
                            topic.pinned ? 'Fixare anulată.' : 'Subiect fixat sus.'
                          )
                        }
                        className="px-2.5 py-1 text-xs border border-[var(--border-hairline)] hover:border-[var(--accent)] inline-flex items-center gap-1 cursor-pointer"
                      >
                        <Pin className="w-3 h-3 text-[var(--accent)]" />
                        {topic.pinned ? 'Unpin' : 'Pin'}
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          handleForumPatch(
                            topic.id,
                            { locked: !topic.locked },
                            topic.locked ? 'Subiect deblocat.' : 'Subiect blocat.'
                          )
                        }
                        className="px-2.5 py-1 text-xs border border-[var(--border-hairline)] hover:border-[var(--warning)] inline-flex items-center gap-1 cursor-pointer"
                      >
                        {topic.locked ? (
                          <>
                            <Unlock className="w-3 h-3 text-[var(--success)]" /> Deblochează
                          </>
                        ) : (
                          <>
                            <Lock className="w-3 h-3 text-[var(--warning)]" /> Blochează
                          </>
                        )}
                      </button>
                      {topic.replies.length > 0 && (
                        <button
                          type="button"
                          onClick={() => setExpandedTopicId(expanded ? null : topic.id)}
                          className="px-2.5 py-1 text-xs border border-[var(--border-hairline)] cursor-pointer"
                        >
                          {expanded ? 'Ascunde răspunsuri' : `Răspunsuri (${topic.replies.length})`}
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => handleDeleteTopic(topic)}
                        className="px-2.5 py-1 text-xs border border-[var(--border-hairline)] text-[var(--danger)] hover:border-[var(--danger)] cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>

                  {expanded && topic.replies.length > 0 && (
                    <div className="pl-4 border-l-2 border-[var(--border-hairline)] space-y-2">
                      {topic.replies.map((rep) => (
                        <div
                          key={rep.id}
                          className="p-2.5 border border-[var(--border-muted)] bg-[var(--bg-canvas)] flex items-start justify-between gap-3 text-xs"
                        >
                          <div className="min-w-0">
                            <p className="font-semibold">
                              {rep.authorName}{' '}
                              <span className="font-normal text-[var(--text-muted)]">
                                · {rep.createdAt.slice(0, 16).replace('T', ' ')}
                              </span>
                            </p>
                            <p className="text-[var(--text-secondary)] mt-0.5">{rep.content}</p>
                          </div>
                          <button
                            type="button"
                            onClick={() =>
                              handleForumPatch(
                                topic.id,
                                { deleteReplyId: rep.id },
                                'Răspuns șters din forum.'
                              )
                            }
                            className="text-[var(--danger)] p-1 cursor-pointer shrink-0"
                            title="Șterge răspuns"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              );
            })
          )}
        </div>
      )}
    </div>
  );
}
