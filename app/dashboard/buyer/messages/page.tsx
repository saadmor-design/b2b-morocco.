'use client';

import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { createClient } from '@/lib/supabase';

interface User {
  id: string;
  email?: string;
  user_metadata?: {
    name?: string;
    company_name?: string;
  };
}

interface Message {
  id: string;
  sender_id: string;
  receiver_id: string;
  product_id: string;
  content: string;
  created_at: string;
  read: boolean;
  rfq_id?: string;
  message_type?: string;
}

interface Product {
  id: string;
  title: string;
  image_url?: string;
  marketplace_price_mad: number;
}

interface Conversation {
  id: string;
  product_id: string;
  other_user_id: string;
  other_user_email?: string;
  other_user_company?: string;
  product_title?: string;
  product_image?: string;
  last_message?: string;
  last_message_at?: string;
  unread_count: number;
}

export default function MessagesPage() {
  const [user, setUser] = useState<User | null>(null);
  const [conversations, setConversations] = useState<Conversation[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedConversation, setSelectedConversation] = useState<Conversation | null>(null);
  const [chatMessages, setChatMessages] = useState<Message[]>([]);
  const [newMessage, setNewMessage] = useState('');
  const [rfqDataMap, setRfqDataMap] = useState<Record<string, any>>({});
  const router = useRouter();

  useEffect(() => {
    const checkAuth = async () => {
      try {
        const supabase = createClient();
        const { data: { user } } = await supabase.auth.getUser();
        
        if (!user) {
          router.push('/login');
          return;
        }
        
        setUser(user);
      } catch (error) {
        console.error('Auth error:', error);
        router.push('/login');
      } finally {
        setLoading(false);
      }
    };

    checkAuth();
  }, [router]);

  useEffect(() => {
    const fetchConversations = async () => {
      if (!user) return;

      try {
        const supabase = createClient();

        // Fetch messages where user is sender or receiver
        const { data: messagesData, error: messagesError } = await supabase
          .from('messages')
          .select('*')
          .or(`sender_id.eq.${user.id},receiver_id.eq.${user.id}`)
          .order('created_at', { ascending: false });

        if (messagesError) {
          console.error('Error fetching messages:', messagesError);
          return;
        }

        if (!messagesData || messagesData.length === 0) {
          setConversations([]);
          return;
        }

        // Group messages by product and other user
        const conversationMap = new Map<string, Conversation>();

        for (const message of messagesData) {
          const otherUserId = message.sender_id === user.id ? message.receiver_id : message.sender_id;
          const key = `${otherUserId}_${message.product_id}`;

          if (!conversationMap.has(key)) {
            conversationMap.set(key, {
              id: key,
              product_id: message.product_id,
              other_user_id: otherUserId,
              last_message: message.content,
              last_message_at: message.created_at,
              unread_count: message.receiver_id === user.id && !message.read ? 1 : 0,
            });
          } else {
            const conv = conversationMap.get(key)!;
            if (message.receiver_id === user.id && !message.read) {
              conv.unread_count++;
            }
          }
        }

        // Fetch product and user details for each conversation
        const conversationsArray = Array.from(conversationMap.values());
        
        for (const conv of conversationsArray) {
          // Fetch product details
          const { data: productData } = await supabase
            .from('products')
            .select('title, image_url')
            .eq('id', conv.product_id)
            .single();

          if (productData) {
            conv.product_title = productData.title;
            conv.product_image = productData.image_url;
          }

          // Fetch other user details from profiles
          const { data: profileData } = await supabase
            .from('profiles')
            .select('company_name')
            .eq('id', conv.other_user_id)
            .single();

          if (profileData) {
            conv.other_user_company = profileData.company_name;
          }
        }

        setConversations(conversationsArray);
      } catch (error) {
        console.error('Error fetching conversations:', error);
      }
    };

    fetchConversations();
  }, [user]);

  const openConversation = async (conversation: Conversation) => {
    setSelectedConversation(conversation);
    
    if (!user || !conversation) return;

    try {
      const supabase = createClient();

      // Fetch all messages for this conversation
      const { data: messagesData, error: messagesError } = await supabase
        .from('messages')
        .select('*')
        .eq('product_id', conversation.product_id)
        .or(`sender_id.eq.${user.id},receiver_id.eq.${user.id}`)
        .or(`sender_id.eq.${conversation.other_user_id},receiver_id.eq.${conversation.other_user_id}`)
        .order('created_at', { ascending: true });

      if (messagesError) {
        console.error('Error fetching chat messages:', messagesError);
        return;
      }

      setChatMessages(messagesData || []);

      // Fetch RFQ data for messages with rfq_id
      const rfqMessages = messagesData?.filter(m => m.rfq_id) || [];
      if (rfqMessages.length > 0) {
        const rfqIds = [...new Set(rfqMessages.map(m => m.rfq_id))];
        const { data: rfqs } = await supabase
          .from('rfq_requests')
          .select('*')
          .in('id', rfqIds);
        if (rfqs) {
          const map: Record<string, any> = {};
          rfqs.forEach(r => { map[r.id] = r; });
          setRfqDataMap(map);
        }
      }

      // Mark messages as read
      const unreadMessages = messagesData?.filter(
        msg => msg.receiver_id === user.id && !msg.read
      );

      if (unreadMessages && unreadMessages.length > 0) {
        await supabase
          .from('messages')
          .update({ read: true })
          .in('id', unreadMessages.map(msg => msg.id));
      }
    } catch (error) {
      console.error('Error opening conversation:', error);
    }
  };

  const handleAcceptCounter = async (rfqId: string) => {
    const supabase = createClient();
    const { data: rfq, error: rfqError } = await supabase
      .from('rfq_requests')
      .select('*')
      .eq('id', rfqId)
      .single();
    if (rfqError || !rfq) return;

    const { error: orderError } = await supabase
      .from('buyer_orders')
      .insert({
        buyer_id: rfq.buyer_id,
        product_id: rfq.product_id,
        quantity: rfq.quantity,
        unit_price_paid: rfq.counter_price ?? rfq.proposed_price,
        total_amount: (rfq.counter_price ?? rfq.proposed_price) * rfq.quantity,
        status: 'confirmed',
        payment_method: 'pending'
      });
    if (orderError) return;

    await supabase.from('rfq_requests').update({ status: 'accepted' }).eq('id', rfqId);
    await supabase.from('notifications').update({ is_read: true }).eq('rfq_id', rfqId);

    const { data: updatedRfq } = await supabase.from('rfq_requests').select('*').eq('id', rfqId).single();
    if (updatedRfq) setRfqDataMap(prev => ({ ...prev, [rfqId]: updatedRfq }));
  };

  const handleDeclineCounter = async (rfqId: string) => {
    const supabase = createClient();
    await supabase.from('rfq_requests').update({ status: 'rejected' }).eq('id', rfqId);
    await supabase.from('notifications').update({ is_read: true }).eq('rfq_id', rfqId);

    const { data: updatedRfq } = await supabase.from('rfq_requests').select('*').eq('id', rfqId).single();
    if (updatedRfq) setRfqDataMap(prev => ({ ...prev, [rfqId]: updatedRfq }));
  };

  const sendMessage = async () => {
    if (!newMessage.trim() || !selectedConversation || !user) return;

    try {
      const supabase = createClient();

      const { data, error } = await supabase
        .from('messages')
        .insert({
          sender_id: user.id,
          receiver_id: selectedConversation.other_user_id,
          product_id: selectedConversation.product_id,
          content: newMessage.trim(),
          created_at: new Date().toISOString(),
          read: false,
        })
        .select()
        .single();

      if (error) {
        console.error('Error sending message:', error);
        return;
      }

      setChatMessages(prev => [...prev, data]);
      setNewMessage('');
    } catch (error) {
      console.error('Error sending message:', error);
    }
  };

  const goBack = () => {
    router.push('/dashboard/buyer');
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <div className="text-gray-600">Loading...</div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-50">
      {/* Header */}
      <nav className="bg-white shadow-sm border-b border-gray-200 sticky top-0 z-50">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex justify-between items-center h-16">
            <div className="flex items-center space-x-4">
              <button
                onClick={goBack}
                className="p-2 text-gray-600 hover:text-orange-600 transition-colors"
              >
                <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" />
                </svg>
              </button>
              <h1 className="text-2xl font-bold text-orange-600">Messages</h1>
            </div>
            <span className="text-sm text-gray-500">{conversations.length} conversations</span>
          </div>
        </div>
      </nav>

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6">
        {conversations.length === 0 ? (
          <div className="text-center py-16">
            <svg className="mx-auto h-16 w-16 text-gray-300 mb-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 12h.01M12 12h.01M16 12h.01M21 12c0 4.418-4.03 8-9 8a9.863 9.863 0 01-4.255-.949L3 20l1.395-3.72C3.512 15.042 3 13.574 3 12c0-4.418 4.03-8 9-8s9 3.582 9 8z" />
            </svg>
            <h3 className="text-lg font-medium text-gray-900 mb-2">No conversations yet</h3>
            <p className="text-gray-500 mb-4">Start messaging factories about products you're interested in</p>
            <button
              onClick={goBack}
              className="px-6 py-2 bg-orange-600 text-white rounded-lg hover:bg-orange-700 transition-colors"
            >
              Browse Products
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            {/* Conversations List */}
            <div className="lg:col-span-1 bg-white rounded-lg shadow-sm border border-gray-200 overflow-hidden">
              <div className="p-4 border-b border-gray-200">
                <h2 className="font-semibold text-gray-800">Conversations</h2>
              </div>
              <div className="divide-y divide-gray-200 max-h-[600px] overflow-y-auto">
                {conversations.map((conversation) => (
                  <button
                    key={conversation.id}
                    onClick={() => openConversation(conversation)}
                    className={`w-full p-4 flex items-start space-x-3 hover:bg-gray-50 transition-colors text-left ${
                      selectedConversation?.id === conversation.id ? 'bg-blue-50 border-l-4 border-blue-500' : ''
                    }`}
                  >
                    <div className="w-12 h-12 bg-gray-200 rounded-lg flex-shrink-0 overflow-hidden">
                      {conversation.product_image ? (
                        <img 
                          src={conversation.product_image} 
                          alt={conversation.product_title} 
                          className="w-full h-full object-cover"
                        />
                      ) : (
                        <div className="w-full h-full flex items-center justify-center text-gray-400">
                          <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z" />
                          </svg>
                        </div>
                      )}
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="font-medium text-gray-900 line-clamp-1">
                        {conversation.product_title || 'Product'}
                      </p>
                      <p className="text-sm text-gray-500 line-clamp-1">
                        {conversation.other_user_company || 'Factory'}
                      </p>
                      <p className="text-sm text-gray-600 line-clamp-1 mt-1">
                        {conversation.last_message}
                      </p>
                      <p className="text-xs text-gray-400 mt-1">
                        {conversation.last_message_at && new Date(conversation.last_message_at).toLocaleDateString()}
                      </p>
                    </div>
                    {conversation.unread_count > 0 && (
                      <span className="bg-orange-600 text-white text-xs rounded-full px-2 py-1 min-w-[20px] text-center">
                        {conversation.unread_count}
                      </span>
                    )}
                  </button>
                ))}
              </div>
            </div>

            {/* Chat Area */}
            <div className="lg:col-span-2 bg-white rounded-lg shadow-sm border border-gray-200 flex flex-col h-[600px]">
              {selectedConversation ? (
                <>
                  {/* Chat Header */}
                  <div className="p-4 border-b border-gray-200 flex items-center space-x-3">
                    <div className="w-10 h-10 bg-gray-200 rounded-lg flex-shrink-0 overflow-hidden">
                      {selectedConversation.product_image ? (
                        <img 
                          src={selectedConversation.product_image} 
                          alt={selectedConversation.product_title}
                          className="w-full h-full object-cover"
                        />
                      ) : (
                        <div className="w-full h-full flex items-center justify-center text-gray-400">
                          <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z" />
                          </svg>
                        </div>
                      )}
                    </div>
                    <div>
                      <h3 className="font-semibold text-gray-800">
                        {selectedConversation.product_title || 'Product'}
                      </h3>
                      <p className="text-sm text-gray-500">
                        {selectedConversation.other_user_company || 'Factory'}
                      </p>
                    </div>
                  </div>

                  {/* Messages */}
                  <div className="flex-1 overflow-y-auto p-4 space-y-3">
                    {chatMessages.length === 0 ? (
                      <div className="text-center text-gray-400 mt-8">
                        <p>No messages yet. Start the conversation!</p>
                      </div>
                    ) : (
                      chatMessages.map((message) => {
                        const rfq = message.rfq_id ? rfqDataMap[message.rfq_id] : null;
                        const isCountered = rfq?.status === 'countered';
                        const isAccepted = rfq?.status === 'accepted';
                        const isRejected = rfq?.status === 'rejected';

                        return (
                          <div
                            key={message.id}
                            className={`flex ${message.sender_id === user?.id ? 'justify-end' : 'justify-start'}`}
                          >
                            {message.rfq_id && rfq ? (
                              <div className="max-w-sm">
                                {isAccepted && (
                                  <div className="rounded-2xl border border-green-500/30 bg-green-500/10 p-4">
                                    <div className="flex items-center gap-2 mb-2">
                                      <span className="text-green-400 text-lg">✅</span>
                                      <span className="text-green-400 font-semibold text-sm">Devis Accepté</span>
                                    </div>
                                    <p className="text-white/80 text-sm mb-3">Votre commande de {rfq.quantity} unités à {rfq.proposed_price} MAD a été confirmée.</p>
                                    <div className="bg-white/5 rounded-xl p-3 mb-3 text-xs text-white/60 space-y-1">
                                      <div className="flex justify-between"><span>Quantité</span><span className="text-white font-medium">{rfq.quantity}</span></div>
                                      <div className="flex justify-between"><span>Prix unitaire</span><span className="text-white font-medium">{rfq.proposed_price} MAD</span></div>
                                      <div className="flex justify-between border-t border-white/10 pt-1"><span>Total</span><span className="text-green-400 font-bold">{rfq.proposed_price * rfq.quantity} MAD</span></div>
                                    </div>
                                    <button onClick={() => router.push('/dashboard/buyer?tab=orders')} className="w-full py-2 rounded-xl bg-green-500 hover:bg-green-400 text-white text-sm font-semibold transition">Voir ma commande →</button>
                                  </div>
                                )}
                                {isCountered && (
                                  <div className="rounded-2xl border border-orange-500/30 bg-orange-500/10 p-4">
                                    <div className="flex items-center gap-2 mb-2">
                                      <span className="text-orange-400 text-lg">🔄</span>
                                      <span className="text-orange-400 font-semibold text-sm">Contre-offre reçue</span>
                                    </div>
                                    <p className="text-white/60 text-sm italic mb-3">"{rfq.counter_message}"</p>
                                    <div className="bg-white/5 rounded-xl p-3 mb-3 text-xs text-white/60 space-y-1">
                                      <div className="flex justify-between"><span>Votre prix</span><span className="text-white/40 line-through">{rfq.proposed_price} MAD</span></div>
                                      <div className="flex justify-between"><span>Prix proposé</span><span className="text-orange-400 font-bold">{rfq.counter_price} MAD</span></div>
                                      <div className="flex justify-between border-t border-white/10 pt-1"><span>Total</span><span className="text-white font-bold">{rfq.counter_price * rfq.quantity} MAD</span></div>
                                    </div>
                                    <div className="flex gap-2">
                                      <button onClick={() => handleAcceptCounter(rfq.id)} className="flex-1 py-2 rounded-xl bg-green-500 hover:bg-green-400 text-white text-sm font-semibold transition">✅ Accepter</button>
                                      <button onClick={() => handleDeclineCounter(rfq.id)} className="flex-1 py-2 rounded-xl bg-red-500/20 hover:bg-red-500/30 text-red-400 text-sm font-semibold transition border border-red-500/30">❌ Décliner</button>
                                    </div>
                                  </div>
                                )}
                                {isRejected && (
                                  <div className="rounded-2xl border border-red-500/30 bg-red-500/10 p-4">
                                    <div className="flex items-center gap-2 mb-2">
                                      <span className="text-red-400 text-lg">❌</span>
                                      <span className="text-red-400 font-semibold text-sm">Devis Refusé</span>
                                    </div>
                                    <p className="text-white/60 text-sm">Votre demande de devis a été refusée par le fournisseur.</p>
                                  </div>
                                )}
                              </div>
                            ) : (
                              <div className={`max-w-[70%] px-4 py-2 rounded-lg ${message.sender_id === user?.id ? 'bg-blue-600 text-white' : 'bg-gray-100 text-gray-800'}`}>
                                <p className="text-sm">{message.content}</p>
                              </div>
                            )}
                            <p className="text-xs mt-1 opacity-70">
                              {new Date(message.created_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                            </p>
                          </div>
                        );
                      })
                    )}
                  </div>

                  {/* Message Input */}
                  <div className="p-4 border-t border-gray-200">
                    <div className="flex space-x-2">
                      <input
                        type="text"
                        value={newMessage}
                        onChange={(e) => setNewMessage(e.target.value)}
                        onKeyPress={(e) => e.key === 'Enter' && sendMessage()}
                        placeholder="Type your message..."
                        className="flex-1 px-4 py-2 border border-gray-300 rounded-lg focus:outline-none focus:border-blue-500 focus:ring-1 focus:ring-blue-500"
                      />
                      <button
                        onClick={sendMessage}
                        disabled={!newMessage.trim()}
                        className="px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
                      >
                        <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 19l9 2-9-18-9 18 9-2zm0 0v-8" />
                        </svg>
                      </button>
                    </div>
                  </div>
                </>
              ) : (
                <div className="flex-1 flex items-center justify-center text-gray-400">
                  <div className="text-center">
                    <svg className="mx-auto w-16 h-16 mb-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 12h.01M12 12h.01M16 12h.01M21 12c0 4.418-4.03 8-9 8a9.863 9.863 0 01-4.255-.949L3 20l1.395-3.72C3.512 15.042 3 13.574 3 12c0-4.418 4.03-8 9-8s9 3.582 9 8z" />
                    </svg>
                    <p className="text-lg">Select a conversation to start chatting</p>
                  </div>
                </div>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
