import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  ArrowLeft,
  Flag,
  MessageSquare,
  RefreshCw,
  Send,
  ShieldCheck,
  Store,
  UserPlus,
  AlertTriangle,
  CheckCircle2,
  Clock,
} from 'lucide-react';
import type {
  ApprovedSellerProfile,
  ChatConversationSummary,
  ChatMessage,
  SellerApplication,
  UserPublic,
} from '../shared/types.ts';
import { api } from '../lib/api.ts';
import { UserAvatar } from './SlotGlyphs.tsx';

interface SellersDirectoryViewProps {
  user: UserPublic | null;
  onRequireAuth: () => void;
  onUnreadChanged?: (count: number) => void;
  onBack: () => void;
}

export function SellersDirectoryView({
  user,
  onRequireAuth,
  onUnreadChanged,
  onBack,
}: SellersDirectoryViewProps) {
  const [tab, setTab] = useState<'directory' | 'messages' | 'apply'>('directory');
  const [sellers, setSellers] = useState<ApprovedSellerProfile[]>([]);
  const [conversations, setConversations] = useState<ChatConversationSummary[]>([]);
  const [myApplication, setMyApplication] = useState<SellerApplication | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  // Thread state
  const [activePartnerId, setActivePartnerId] = useState<string | null>(null);
  const [activeConvId, setActiveConvId] = useState<string | null>(null);
  const [activePartnerInfo, setActivePartnerInfo] = useState<{
    id: string;
    username: string;
    sellerLabel?: string;
    role: string;
  } | null>(null);
  const [canReply, setCanReply] = useState(true);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [draft, setDraft] = useState('');
  const [sending, setSending] = useState(false);

  // Abuse report state
  const [reportOpen, setReportOpen] = useState(false);
  const [reportReason, setReportReason] = useState('');
  const [reportBusy, setReportBusy] = useState(false);

  // Seller application form
  const [appDisplayName, setAppDisplayName] = useState('');
  const [appDescription, setAppDescription] = useState('');
  const [appContactInfo, setAppContactInfo] = useState('');
  const [appBusy, setAppBusy] = useState(false);

  const threadEndRef = useRef<HTMLDivElement | null>(null);

  const refreshData = useCallback(async () => {
    if (!user) return;
    setLoading(true);
    setError(null);
    try {
      const [dirRes, convRes, appRes] = await Promise.all([
        api.getApprovedSellersDirectory(),
        api.getMessageConversations(),
        api.getMySellerApplication(),
      ]);
      setSellers(dirRes.sellers);
      setConversations(convRes.conversations);
      setMyApplication(appRes.application);
      const unread = convRes.conversations.reduce((s, c) => s + c.unreadCount, 0);
      onUnreadChanged?.(unread);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Satıcı listesi yüklenemedi.');
    } finally {
      setLoading(false);
    }
  }, [user, onUnreadChanged]);

  const loadThread = useCallback(
    async (partnerId: string) => {
      if (!user) return;
      setError(null);
      try {
        const res = await api.getMessageThread(partnerId);
        setActivePartnerId(partnerId);
        setActiveConvId(res.conversationId);
        setActivePartnerInfo({
          id: res.partner.id,
          username: res.partner.username,
          sellerLabel: res.partner.sellerLabel,
          role: res.partner.role,
        });
        setCanReply(res.canReply);
        setMessages(res.messages);
        const convRes = await api.getMessageConversations();
        setConversations(convRes.conversations);
        onUnreadChanged?.(convRes.conversations.reduce((s, c) => s + c.unreadCount, 0));
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Mesaj geçmişi açılamadı.');
      }
    },
    [user, onUnreadChanged]
  );

  useEffect(() => {
    if (user) {
      void refreshData();
    }
  }, [user, refreshData]);

  // Light polling while the messages tab is open with an active thread
  useEffect(() => {
    if (!user || tab !== 'messages' || !activePartnerId) return;
    const timer = window.setInterval(() => {
      void loadThread(activePartnerId);
    }, 10000);
    return () => window.clearInterval(timer);
  }, [user, tab, activePartnerId, loadThread]);

  useEffect(() => {
    threadEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages.length]);

  const handleOpenChatWithSeller = (seller: ApprovedSellerProfile) => {
    setTab('messages');
    setReportOpen(false);
    void loadThread(seller.id);
  };

  const handleSendMessage = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activePartnerId || !draft.trim() || sending) return;
    setSending(true);
    setError(null);
    try {
      const res = await api.sendDirectMessage(activePartnerId, draft.trim());
      setMessages((prev) => [...prev, res.message]);
      setDraft('');
      setActiveConvId(res.message.conversationId);
      const convRes = await api.getMessageConversations();
      setConversations(convRes.conversations);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Mesaj gönderilemedi.');
    } finally {
      setSending(false);
    }
  };

  const handleSubmitReport = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activePartnerInfo || !activeConvId || reportReason.trim().length < 5) return;
    setReportBusy(true);
    setError(null);
    try {
      await api.reportChatAbuse({
        reportedUserId: activePartnerInfo.id,
        conversationId: activeConvId,
        reason: reportReason.trim(),
      });
      setReportOpen(false);
      setReportReason('');
      setNotice('Şikâyetiniz yönetici incelemesine iletildi.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Şikâyet gönderilemedi.');
    } finally {
      setReportBusy(false);
    }
  };

  const handleSubmitApplication = async (e: React.FormEvent) => {
    e.preventDefault();
    if (appBusy) return;
    setAppBusy(true);
    setError(null);
    setNotice(null);
    try {
      const res = await api.applyAsSeller({
        displayName: appDisplayName.trim(),
        description: appDescription.trim(),
        contactInfo: appContactInfo.trim(),
      });
      setMyApplication(res.application);
      setAppDisplayName('');
      setAppDescription('');
      setAppContactInfo('');
      setNotice('Çip satıcısı başvurunuz alındı. Admin onayından sonra dizinde görünür.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Başvuru gönderilemedi.');
    } finally {
      setAppBusy(false);
    }
  };

  if (!user) {
    return (
      <div className="max-w-3xl mx-auto px-4 py-12 pb-24 text-center space-y-4">
        <div className="w-14 h-14 mx-auto rounded-2xl bg-[#f5c542]/15 border border-[#f5c542]/40 flex items-center justify-center">
          <Store className="w-7 h-7 text-[#f5c542]" />
        </div>
        <h1 className="font-display text-2xl font-bold text-gold-gradient">Onaylı Çip Satıcıları</h1>
        <p className="text-sm text-[#a8b0c6] max-w-md mx-auto">
          Yalnızca admin tarafından onaylanan çip satıcılarını görmek, özel mesaj göndermek ve satıcı başvurusu yapmak için giriş yapın.
        </p>
        <div className="flex items-center justify-center gap-3 pt-2">
          <button
            type="button"
            onClick={onBack}
            className="min-h-[42px] px-4 rounded-xl bg-white/5 border border-white/15 text-sm text-[#cbd5e1] cursor-pointer"
          >
            Geri Dön
          </button>
          <button
            type="button"
            onClick={onRequireAuth}
            className="min-h-[42px] px-5 rounded-xl bg-[#f5c542] text-[#171003] text-sm font-bold cursor-pointer"
          >
            Giriş Yap
          </button>
        </div>
      </div>
    );
  }

  const totalUnread = conversations.reduce((s, c) => s + c.unreadCount, 0);

  return (
    <div className="max-w-6xl mx-auto px-3 sm:px-6 py-5 pb-24 lg:pb-12 space-y-5">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0">
          <button
            type="button"
            onClick={onBack}
            className="min-h-[40px] px-3 rounded-xl bg-[#0e1428] border border-white/15 hover:border-[#f5c542]/60 text-xs font-semibold flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4" />
            Geri
          </button>
          <div className="min-w-0">
            <h1 className="font-display text-xl sm:text-2xl font-bold text-gold-gradient truncate">
              Çip Satıcıları
            </h1>
            <p className="text-xs text-[#a8b0c6]">
              Yalnızca admin tarafından onaylı ve aktif satıcılar listelenir.
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={() => void refreshData()}
          disabled={loading}
          className="min-h-[40px] px-3.5 rounded-xl bg-[#101529] border border-white/15 hover:border-[#f5c542]/50 text-xs font-semibold text-[#e2e8f0] flex items-center gap-1.5 cursor-pointer"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
          Yenile
        </button>
      </div>

      {/* Tabs */}
      <div className="flex items-center gap-1 p-1 rounded-xl bg-[#0c1020] border border-white/10 overflow-x-auto no-scrollbar w-fit max-w-full">
        <button
          type="button"
          onClick={() => setTab('directory')}
          className={`min-h-[40px] px-4 rounded-lg text-xs sm:text-sm font-semibold flex items-center gap-2 whitespace-nowrap cursor-pointer ${
            tab === 'directory' ? 'bg-[#f5c542] text-[#171003]' : 'text-[#b5bdd2] hover:text-white'
          }`}
        >
          <Store className="w-4 h-4" />
          Onaylı Satıcılar ({sellers.length})
        </button>
        <button
          type="button"
          onClick={() => setTab('messages')}
          className={`min-h-[40px] px-4 rounded-lg text-xs sm:text-sm font-semibold flex items-center gap-2 whitespace-nowrap cursor-pointer ${
            tab === 'messages' ? 'bg-[#f5c542] text-[#171003]' : 'text-[#b5bdd2] hover:text-white'
          }`}
        >
          <MessageSquare className="w-4 h-4" />
          Mesajlarım
          {totalUnread > 0 && (
            <span className="ml-0.5 px-1.5 py-0.5 rounded-full bg-[#ef4444] text-white text-[10px] font-bold">
              {totalUnread}
            </span>
          )}
        </button>
        {user.role !== 'admin' && user.role !== 'seller' && (
          <button
            type="button"
            onClick={() => setTab('apply')}
            className={`min-h-[40px] px-4 rounded-lg text-xs sm:text-sm font-semibold flex items-center gap-2 whitespace-nowrap cursor-pointer ${
              tab === 'apply' ? 'bg-[#f5c542] text-[#171003]' : 'text-[#b5bdd2] hover:text-white'
            }`}
          >
            <UserPlus className="w-4 h-4" />
            Satıcı Başvurusu
          </button>
        )}
      </div>

      {error && (
        <div className="px-4 py-3 rounded-xl bg-[#ef4444]/15 border border-[#ef4444]/40 text-xs sm:text-sm text-[#fecaca] flex items-center gap-2">
          <AlertTriangle className="w-4 h-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}
      {notice && (
        <div className="px-4 py-3 rounded-xl bg-[#16a34a]/15 border border-[#22c55e]/35 text-xs sm:text-sm text-[#bbf7d0] flex items-center justify-between gap-2">
          <span className="flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 shrink-0" />
            {notice}
          </span>
          <button type="button" onClick={() => setNotice(null)} className="text-xs underline cursor-pointer">
            Kapat
          </button>
        </div>
      )}

      {/* Directory Tab */}
      {tab === 'directory' && (
        <div>
          {sellers.length === 0 ? (
            <div className="rounded-2xl bg-[#101529] border border-white/10 p-8 text-center space-y-2">
              <Store className="w-10 h-10 mx-auto text-[#64748b]" />
              <p className="text-sm font-semibold text-white">Henüz onaylı çip satıcısı bulunmuyor</p>
              <p className="text-xs text-[#94a3b8] max-w-md mx-auto">
                Güvenlik gereği yalnızca admin tarafından incelenip onaylanan gerçek satıcılar burada gösterilir. Sahte satıcı veya yapay çevrimiçi durumu gösterilmez.
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {sellers.map((seller) => (
                <div
                  key={seller.id}
                  className="rounded-2xl bg-[#101529] border border-[#f5c542]/25 p-5 flex flex-col gap-3"
                >
                  <div className="flex items-center gap-3">
                    <UserAvatar avatarUrl={seller.avatarUrl} username={seller.username} size="md" />
                    <div className="min-w-0 flex-1">
                      <h2 className="text-sm font-bold text-[#fff3c4] truncate">{seller.sellerLabel}</h2>
                      <p className="text-[11px] text-[#94a3b8] truncate">@{seller.username}</p>
                    </div>
                  </div>
                  <p className="text-xs text-[#cbd5e1] line-clamp-3 min-h-[40px]">{seller.description}</p>
                  <div className="flex items-center justify-between text-[11px] text-[#a8b0c6] pt-2 border-t border-white/10">
                    <span className="flex items-center gap-1 text-[#4ade80]">
                      <ShieldCheck className="w-3.5 h-3.5" />
                      Admin Onaylı
                    </span>
                    <span>Mesaja Açık</span>
                  </div>
                  {seller.id !== user.id && (
                    <button
                      type="button"
                      onClick={() => handleOpenChatWithSeller(seller)}
                      className="min-h-[42px] w-full rounded-xl bg-[#f5c542] text-[#171003] font-bold text-xs flex items-center justify-center gap-2 hover:brightness-105 cursor-pointer"
                    >
                      <MessageSquare className="w-4 h-4" />
                      Mesaj Gönder
                    </button>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Messages Tab */}
      {tab === 'messages' && (
        <div className="grid grid-cols-1 md:grid-cols-12 gap-4">
          {/* Conversations List */}
          <div className={`md:col-span-4 rounded-2xl bg-[#101529] border border-white/10 p-3 space-y-2 ${activePartnerId ? 'hidden md:block' : 'block'}`}>
            <p className="text-xs font-semibold text-[#fde68a] px-2 py-1">Özel Sohbetlerim</p>
            {conversations.length === 0 ? (
              <p className="text-xs text-[#94a3b8] px-2 py-4">
                Henüz mesaj geçmişiniz yok. Onaylı Satıcılar sekmesinden bir satıcıya mesaj gönderebilirsiniz.
              </p>
            ) : (
              conversations.map((conv) => {
                const selected = conv.partnerId === activePartnerId;
                return (
                  <button
                    key={conv.conversationId}
                    type="button"
                    onClick={() => void loadThread(conv.partnerId)}
                    className={`w-full text-left rounded-xl p-3 border transition cursor-pointer ${
                      selected
                        ? 'bg-[#f5c542]/15 border-[#f5c542]/50'
                        : 'bg-[#080b16] border-white/5 hover:border-white/20'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-bold text-white truncate">
                        {conv.partnerLabel || conv.partnerUsername}
                      </span>
                      {conv.unreadCount > 0 && (
                        <span className="px-1.5 py-0.5 rounded-full bg-[#ef4444] text-white text-[10px] font-bold">
                          {conv.unreadCount}
                        </span>
                      )}
                    </div>
                    <p className="text-[11px] text-[#94a3b8] truncate mt-1">{conv.lastMessageBody}</p>
                    <p className="text-[10px] text-[#64748b] mt-1">
                      {new Date(conv.lastMessageAt).toLocaleString('tr-TR')}
                    </p>
                  </button>
                );
              })
            )}
          </div>

          {/* Active Thread */}
          <div className={`md:col-span-8 rounded-2xl bg-[#101529] border border-white/10 flex flex-col min-h-[380px] ${activePartnerId ? 'flex' : 'hidden md:flex'}`}>
            {!activePartnerInfo ? (
              <div className="flex-1 flex flex-col items-center justify-center p-8 text-center text-xs text-[#94a3b8]">
                <MessageSquare className="w-8 h-8 mb-2 text-[#475569]" />
                Görüntülemek için sol listeden bir sohbet veya dizinden bir satıcı seçin.
              </div>
            ) : (
              <>
                <div className="flex items-center justify-between gap-2 px-4 py-3 border-b border-white/10">
                  <div className="flex items-center gap-2 min-w-0">
                    <button
                      type="button"
                      onClick={() => setActivePartnerId(null)}
                      className="md:hidden min-h-[34px] px-2.5 rounded-lg bg-white/5 text-xs text-[#cbd5e1] cursor-pointer"
                    >
                      ← Liste
                    </button>
                    <div className="min-w-0">
                      <p className="text-sm font-bold text-[#fff3c4] truncate">
                        {activePartnerInfo.sellerLabel || activePartnerInfo.username}
                      </p>
                      <p className="text-[11px] text-[#94a3b8] truncate">@{activePartnerInfo.username}</p>
                    </div>
                  </div>
                  {activeConvId && messages.length > 0 && (
                    <button
                      type="button"
                      onClick={() => setReportOpen((v) => !v)}
                      className="min-h-[34px] px-2.5 rounded-lg bg-[#ef4444]/15 border border-[#ef4444]/35 text-[11px] font-semibold text-[#fecaca] flex items-center gap-1 cursor-pointer"
                    >
                      <Flag className="w-3.5 h-3.5" />
                      Şikâyet
                    </button>
                  )}
                </div>

                {reportOpen && (
                  <form onSubmit={handleSubmitReport} className="p-3 bg-[#1f0f19] border-b border-[#ef4444]/30 flex flex-col sm:flex-row gap-2">
                    <input
                      type="text"
                      required
                      minLength={5}
                      maxLength={500}
                      value={reportReason}
                      onChange={(e) => setReportReason(e.target.value)}
                      placeholder="Şikâyet sebebini kısaca yazın..."
                      className="flex-1 min-h-[38px] px-3 rounded-lg bg-[#080b16] border border-white/15 text-xs text-white outline-none"
                    />
                    <button
                      type="submit"
                      disabled={reportBusy}
                      className="min-h-[38px] px-3 rounded-lg bg-[#ef4444] text-white text-xs font-semibold cursor-pointer disabled:opacity-60"
                    >
                      {reportBusy ? 'Gönderiliyor...' : 'Bildir'}
                    </button>
                  </form>
                )}

                <div className="flex-1 overflow-y-auto p-4 space-y-2.5 max-h-[380px]">
                  {messages.length === 0 ? (
                    <p className="text-center text-xs text-[#94a3b8] py-8">
                      İlk mesajınızı yazarak görüşmeyi başlatın.
                    </p>
                  ) : (
                    messages.map((m) => {
                      const mine = m.senderId === user.id;
                      return (
                        <div key={m.id} className={`flex ${mine ? 'justify-end' : 'justify-start'}`}>
                          <div
                            className={`max-w-[82%] rounded-2xl px-3.5 py-2.5 text-xs leading-relaxed ${
                              mine
                                ? 'bg-[#f5c542] text-[#171003]'
                                : 'bg-[#080b16] border border-white/10 text-[#f1f5f9]'
                            }`}
                          >
                            <p className="whitespace-pre-wrap break-words">{m.body}</p>
                            <p className={`text-[10px] mt-1 ${mine ? 'text-[#523805]' : 'text-[#64748b]'}`}>
                              {new Date(m.createdAt).toLocaleTimeString('tr-TR', {
                                hour: '2-digit',
                                minute: '2-digit',
                              })}
                            </p>
                          </div>
                        </div>
                      );
                    })
                  )}
                  <div ref={threadEndRef} />
                </div>

                <form onSubmit={handleSendMessage} className="p-3 border-t border-white/10 flex gap-2">
                  <input
                    type="text"
                    maxLength={600}
                    disabled={!canReply || sending}
                    value={draft}
                    onChange={(e) => setDraft(e.target.value)}
                    placeholder={
                      canReply ? 'Mesajınızı yazın...' : 'Bu satıcı şu anda aktif olmadığı için mesaj gönderilemez.'
                    }
                    className="flex-1 min-h-[42px] px-3 rounded-xl bg-[#080b16] border border-white/15 focus:border-[#f5c542] outline-none text-xs sm:text-sm text-white disabled:opacity-50"
                  />
                  <button
                    type="submit"
                    disabled={!canReply || sending || !draft.trim()}
                    className="min-h-[42px] px-4 rounded-xl bg-[#f5c542] text-[#171003] font-bold text-xs flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                  >
                    <Send className="w-4 h-4" />
                    Gönder
                  </button>
                </form>
              </>
            )}
          </div>
        </div>
      )}

      {/* Seller Application Tab */}
      {tab === 'apply' && (
        <div className="max-w-xl rounded-2xl bg-[#101529] border border-white/10 p-5 sm:p-6 space-y-4">
          <div>
            <h2 className="font-display text-lg font-bold text-[#fff3c4]">Çip Satıcısı Başvurusu</h2>
            <p className="text-xs text-[#94a3b8] mt-0.5">
              Başvurunuz admin tarafından incelenir. Onaylandığınızda onaylı satıcılar listesinde görünür ve üye mesajlarını yanıtlayabilirsiniz.
            </p>
          </div>

          {myApplication && (
            <div className="rounded-xl bg-[#080b16] border border-white/10 p-3.5 text-xs space-y-1">
              <div className="flex items-center justify-between gap-2">
                <span className="font-semibold text-white">Son Başvuru: {myApplication.displayName}</span>
                <span
                  className={`font-bold flex items-center gap-1 ${
                    myApplication.status === 'approved'
                      ? 'text-[#4ade80]'
                      : myApplication.status === 'rejected'
                        ? 'text-[#fb7185]'
                        : 'text-[#fbbf24]'
                  }`}
                >
                  <Clock className="w-3.5 h-3.5" />
                  {myApplication.status === 'approved'
                    ? 'Onaylandı'
                    : myApplication.status === 'rejected'
                      ? 'Reddedildi'
                      : 'İncelemede'}
                </span>
              </div>
              {myApplication.adminNote && (
                <p className="text-[#94a3b8]">Admin notu: {myApplication.adminNote}</p>
              )}
            </div>
          )}

          {myApplication?.status !== 'pending' && (
            <form onSubmit={handleSubmitApplication} className="space-y-3">
              <div>
                <label className="block text-xs text-[#cbd5e1] mb-1">Satıcı Görünen Adı</label>
                <input
                  type="text"
                  required
                  minLength={2}
                  maxLength={60}
                  value={appDisplayName}
                  onChange={(e) => setAppDisplayName(e.target.value)}
                  placeholder="Ör. Kuzey Çip Merkezi"
                  className="w-full min-h-[42px] px-3 rounded-xl bg-[#080b16] border border-white/15 focus:border-[#f5c542] outline-none text-sm text-white"
                />
              </div>
              <div>
                <label className="block text-xs text-[#cbd5e1] mb-1">Açıklama</label>
                <textarea
                  required
                  minLength={10}
                  maxLength={400}
                  rows={3}
                  value={appDescription}
                  onChange={(e) => setAppDescription(e.target.value)}
                  placeholder="Hizmet saatleriniz ve kısa açıklamanız..."
                  className="w-full p-3 rounded-xl bg-[#080b16] border border-white/15 focus:border-[#f5c542] outline-none text-sm text-white resize-none"
                />
              </div>
              <div>
                <label className="block text-xs text-[#cbd5e1] mb-1">İletişim Bilgisi (Admin görür)</label>
                <input
                  type="text"
                  required
                  minLength={3}
                  maxLength={120}
                  value={appContactInfo}
                  onChange={(e) => setAppContactInfo(e.target.value)}
                  placeholder="Telegram veya iletişim bilginiz"
                  className="w-full min-h-[42px] px-3 rounded-xl bg-[#080b16] border border-white/15 focus:border-[#f5c542] outline-none text-sm text-white"
                />
              </div>
              <button
                type="submit"
                disabled={appBusy}
                className="w-full min-h-[44px] rounded-xl bg-[#f5c542] text-[#171003] font-bold text-sm cursor-pointer disabled:opacity-60"
              >
                {appBusy ? 'Gönderiliyor...' : 'Başvuru Gönder'}
              </button>
            </form>
          )}
        </div>
      )}
    </div>
  );
}
