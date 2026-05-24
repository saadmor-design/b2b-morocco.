'use client';

import { useEffect, useState, Fragment } from 'react';
import { useRouter } from 'next/navigation';
import { createClient } from '@/lib/supabase';
import { useTheme } from '@/contexts/ThemeContext';

import { AreaChart, Area, XAxis, YAxis, Tooltip, ResponsiveContainer } from 'recharts';

interface User {
  id: string;
  email?: string;
  user_metadata?: {
    name?: string;
  };
}

interface Product {
  id: string;
  title: string;
  description?: string;
  category?: string;
  unit?: string;
  base_price_mad: number;
  marketplace_price_mad: number;
  moq: number;
  stock: number;
  image_urls?: string[];
  image_url?: string;
  video_url?: string;
  is_on_sale?: boolean;
  sale_price_mad?: number | null;
  in_stock?: boolean;
  created_at: string;
}

interface Order {
  id: string;
  quantity: number;
  total_amount: number;
  status: string;
  created_at: string;
  product_id: string;
  product?: Product;
}

const ORDER_STATUS_FLOW: Record<string, string> = {
  pending: 'processing',
  processing: 'shipped',
  shipped: 'delivered',
  delivered: ''
};

interface DashboardStats {
  totalProducts: number;
  totalRevenue: number;
  platformCommission: number;
  pendingOrders: number;
}

interface Message {
  id: string;
  sender_id: string;
  receiver_id: string;
  product_id: string;
  content: string;
  created_at: string;
  sender_name?: string;
  product_title?: string;
  message_type?: 'text' | 'offer' | 'counter_offer';
  offer_data?: {
    quantity: number;
    price_per_unit: number;
    total_price: number;
    status: 'pending' | 'accepted' | 'rejected';
  };
}

interface RFQRequest {
  id: string;
  buyer_id: string;
  product_id: string;
  products?: {
    factory_id: string;
    title: string;
    category: string;
    base_price_mad: number;
    marketplace_price_mad: number;
  };
  profiles?: {
    company_name: string;
    contact_email: string;
  };
  quantity: number;
  proposed_price: number;
  message: string;
  status: 'pending' | 'accepted' | 'rejected' | 'countered' | 'completed';
  final_price?: number;
  factory_message?: string;
  created_at: string;
  updated_at: string;
}

type NavigationSection = 'home' | 'products' | 'marketplace' | 'orders' | 'messages' | 'rfq';

const getCommissionPerUnit = (qty: number) => {
  if (qty >= 600) return 10;
  return 5;
};

const navItems = [
  { id: 'home' as NavigationSection, label: 'Home', icon: <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 12l2-2m0 0l7-7 7 7M5 10v10a1 1 0 001 1h3m10-11l2 2m-2-2v10a1 1 0 01-1 1h-3m-6 0a1 1 0 001-1v-4a1 1 0 011-1h2a1 1 0 011 1v4a1 1 0 001 1m-6 0h6" /></svg> },
  { id: 'products' as NavigationSection, label: 'My Products', icon: <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M20 7l-8-4-8 4m16 0l-8 4m8-4v10l-8 4m0-10L4 7m8 4v10M4 7v10l8 4" /></svg> },
  { id: 'marketplace' as NavigationSection, label: 'Marketplace', icon: <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" /></svg> },
  { id: 'orders' as NavigationSection, label: 'Orders', icon: <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M16 11V7a4 4 0 00-8 0v4M5 9h14l1 12H4L5 9z" /></svg> },
  { id: 'messages' as NavigationSection, label: 'Messages', icon: <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 12h.01M12 12h.01M16 12h.01M21 12c0 4.418-4.03 8-9 8a9.863 9.863 0 01-4.255-.949L3 20l1.395-3.72C3.512 15.042 3 13.574 3 12c0-4.418 4.03-8 9-8s9 3.582 9 8z" /></svg> },
  { id: 'rfq' as NavigationSection, label: 'RFQ', icon: <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" /></svg> },
];

const sectionTitles: Record<NavigationSection, string> = {
  home: 'Dashboard Overview',
  products: 'My Products',
  marketplace: 'Marketplace',
  orders: 'Orders',
  messages: 'Messages',
  rfq: 'Quote Requests (RFQ)',
};

export default function FactoryDashboard() {
  const { theme, toggleTheme } = useTheme();
  const [user, setUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<{ company_name: string } | null>(null);
  const [products, setProducts] = useState<Product[]>([]);
  const [orders, setOrders] = useState<Order[]>([]);
  const [stats, setStats] = useState<DashboardStats>({
    totalProducts: 0,
    totalRevenue: 0,
    platformCommission: 0,
    pendingOrders: 0
  });
  const [activeSection, setActiveSection] = useState<NavigationSection>('home');
  const [loading, setLoading] = useState(true);
  const [showEditModal, setShowEditModal] = useState(false);
  const [showAddModal, setShowAddModal] = useState(false);
  const [messages, setMessages] = useState<Message[]>([]);
  const [selectedConversation, setSelectedConversation] = useState<Message | null>(null);
  const [replyContent, setReplyContent] = useState('');
  const [relatedOrderForMessage, setRelatedOrderForMessage] = useState<{id: string; quantity: number; total_amount: number; status: string} | null>(null);
  const [showCounterOfferForm, setShowCounterOfferForm] = useState(false);
  const [counterOfferQuantity, setCounterOfferQuantity] = useState(1);
  const [counterOfferPrice, setCounterOfferPrice] = useState(0);
  const [selectedOfferMessage, setSelectedOfferMessage] = useState<Message | null>(null);
  const [chatMessages, setChatMessages] = useState<any[]>([]);
  const [currentChatBuyer, setCurrentChatBuyer] = useState<string | null>(null);
  const [currentChatProduct, setCurrentChatProduct] = useState<string | null>(null);
  const [editingProduct, setEditingProduct] = useState<Product | null>(null);
  const [editForm, setEditForm] = useState({
    base_price_mad: '',
    marketplace_price_mad: '',
    moq: '',
    stock: '',
    is_on_sale: false,
    sale_price_mad: '',
    in_stock: true
  });
  const [addForm, setAddForm] = useState({
    title: '',
    description: '',
    category: '',
    base_price_mad: '',
    moq: '',
    stock: '',
    unit: 'Piece',
    video_url: '',
    is_on_sale: false,
    sale_price_mad: '',
    in_stock: true
  });
  const [confirmedOrders, setConfirmedOrders] = useState<any[]>([]);
  const [paymentsByOrder, setPaymentsByOrder] = useState<Record<string, any>>({});
  const [productImages, setProductImages] = useState<File[]>([]);
  const [imagePreviews, setImagePreviews] = useState<string[]>([]);
  const [uploadProgress, setUploadProgress] = useState(0);
  const [isUploading, setIsUploading] = useState(false);
  
  // Video upload state
  const [productVideo, setProductVideo] = useState<File | null>(null);
  const [videoPreview, setVideoPreview] = useState<string | null>(null);
  const [videoUploadProgress, setVideoUploadProgress] = useState(0);
  const [isVideoUploading, setIsVideoUploading] = useState(false);
  
  // RFQ state
  const [rfqRequests, setRfqRequests] = useState<RFQRequest[]>([]);
  const [counterPrice, setCounterPrice] = useState(0);
  const [counterMessage, setCounterMessage] = useState('');
  const [activeCounterRfqId, setActiveCounterRfqId] = useState<string | null>(null);
  const [counterInputs, setCounterInputs] = useState<Record<string, { price: string; message: string }>>({});
  
  const [animatedStats, setAnimatedStats] = useState({ totalProducts: 0, totalRevenue: 0, platformCommission: 0, pendingOrders: 0 });
  // Chat/Messages state (new)
  const [conversations, setConversations] = useState<any[]>([]);
  const [activeConversation, setActiveConversation] = useState<string | null>(null);
  const [textMessage, setTextMessage] = useState('');
  const [showCounterForm, setShowCounterForm] = useState(false);
  const [counterRfqId, setCounterRfqId] = useState<string | null>(null);
  const [counterPriceInput, setCounterPriceInput] = useState('');
  const [counterMessageInput, setCounterMessageInput] = useState('');
  const userRole = 'factory';
  const [suspended, setSuspended] = useState(false);
  const [suspensionReason, setSuspensionReason] = useState('');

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

        const { data: profile } = await supabase
          .from('profiles')
          .select('is_suspended, suspension_reason')
          .eq('id', user.id)
          .single();
        
        if (profile?.is_suspended) {
          setSuspended(true);
          setSuspensionReason(profile.suspension_reason || 'Non spécifiée');
          return;
        }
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
    const fetchData = async () => {
      if (!user) return;
      
      try {
        const supabase = createClient();
        console.log('Fetching data for factory user ID:', user.id);
        
        // Fetch products for this factory
        const { data: productsData, error: productsError } = await supabase
          .from('products')
          .select('*')
          .eq('factory_id', user.id)
          .order('created_at', { ascending: false });
        
        // Fetch factory profile
        const { data: profileData } = await supabase
          .from('profiles')
          .select('company_name')
          .eq('id', user.id)
          .single();
        if (profileData) setProfile(profileData);

        // Fetch orders for this factory (join through products)
        const { data: ordersData, error: ordersError } = await supabase
          .from('buyer_orders')
          .select(`
            *,
            product:product_id (*)
          `)
          .eq('product.factory_id', user.id)
          .order('created_at', { ascending: false });
        
        if (productsError) {
          console.error('Error fetching products:', productsError);
        } else {
          setProducts(productsData || []);
        }
        
        if (ordersError) {
          console.error('Error fetching orders:', JSON.stringify(ordersError, null, 2));
          console.error('Orders error details:', {
            message: ordersError.message,
            code: ordersError.code,
            details: ordersError.details,
            hint: ordersError.hint
          });
        } else {
          setOrders(ordersData || []);
        }

        // Fetch payments for orders
        if (ordersData && ordersData.length > 0) {
          const orderIds = ordersData.map(o => o.id);
          const { data: paymentsData } = await supabase
            .from('order_payments')
            .select('*')
            .in('order_id', orderIds);
          if (paymentsData) {
            const paymentsMap: Record<string, any> = {};
            paymentsData.forEach(p => { paymentsMap[p.order_id] = p; });
            setPaymentsByOrder(paymentsMap);
          }
        }
        
        // Fetch messages for this factory
        const { data: messagesData, error: messagesError } = await supabase
          .from('messages')
          .select('*')
          .eq('receiver_id', user.id)
          .order('created_at', { ascending: false });
        
        if (messagesError) {
          console.error('Error fetching messages:', JSON.stringify(messagesError, null, 2));
          console.error('Messages error details:', {
            message: messagesError.message,
            code: messagesError.code,
            details: messagesError.details,
            hint: messagesError.hint
          });
        } else {
          setMessages(messagesData || []);
        }
        
        // Fetch RFQ requests for this factory's products (join through products and profiles)
        const { data: rfqData, error: rfqError } = await supabase
          .from('rfq_requests')
          .select(`
            *,
            products!inner (
              factory_id,
              title,
              base_price_mad,
              marketplace_price_mad
            ),
            profiles!buyer_id (
              company_name,
              contact_email
            )
          `)
          .eq('products.factory_id', user.id)
          .order('created_at', { ascending: false });
        
        if (rfqError) {
          console.error('Error fetching RFQs:', JSON.stringify(rfqError, null, 2));
          console.error('RFQ error details:', {
            message: rfqError.message,
            code: rfqError.code,
            details: rfqError.details,
            hint: rfqError.hint
          });
        } else {
          setRfqRequests(rfqData || []);
        }
        
        // Calculate stats — confirmed orders for revenue & commission
        const { data: confirmedOrdersData } = await supabase
          .from('buyer_orders')
          .select(`
            total_amount,
            platform_commission,
            quantity,
            created_at,
            products!inner (factory_id)
          `)
          .eq('products.factory_id', user.id)
          .eq('status', 'confirmed');

        setConfirmedOrders(confirmedOrdersData || []);

        // Revenue = total_amount - platform_commission (what factory actually receives)
        const totalRevenue = confirmedOrdersData?.reduce((sum, o) => {
          return sum + (o.total_amount - (o.platform_commission || 0));
        }, 0) ?? 0;

        // Commission = platform's cut
        const totalCommission = confirmedOrdersData?.reduce((sum, o) => {
          return sum + (o.platform_commission || 0);
        }, 0) ?? 0;

        const { count: pendingCount } = await supabase
          .from('buyer_orders')
          .select('id', { count: 'exact' })
          .eq('status', 'pending');

        setStats({
          totalProducts: (productsData || []).length,
          totalRevenue,
          platformCommission: totalCommission,
          pendingOrders: pendingCount ?? 0
        });
        
        fetchConversations();
      } catch (error) {
        console.error('Error fetching data:', error);
      }
    };

    if (user) {
      fetchData();
    }
  }, [user]);

  // Subscribe to realtime messages and orders
  useEffect(() => {
    if (!user) return;

    const supabase = createClient();
    console.log('Setting up realtime subscriptions for factory:', user.id);

    // Messages subscription
    const messagesSubscription = supabase
      .channel('factory-messages')
      .on(
        'postgres_changes',
        {
          event: 'INSERT',
          schema: 'public',
          table: 'messages',
          filter: `receiver_id=eq.${user.id}`
        },
        (payload) => {
          console.log('New message received via realtime:', payload);
          const newMessage = payload.new as Message;
          setMessages((prev) => [newMessage, ...prev]);
        }
      )
      .on(
        'postgres_changes',
        {
          event: 'UPDATE',
          schema: 'public',
          table: 'messages',
          filter: `receiver_id=eq.${user.id}`
        },
        (payload) => {
          console.log('Message updated via realtime:', payload);
          const updatedMessage = payload.new as Message;
          setMessages((prev) =>
            prev.map((msg) => (msg.id === updatedMessage.id ? updatedMessage : msg))
          );
        }
      )
      .subscribe((status) => {
        console.log('Messages realtime subscription status:', status);
      });

    // Orders subscription - listen for new orders on factory's products
    const ordersSubscription = supabase
      .channel('factory-orders')
      .on(
        'postgres_changes',
        {
          event: 'INSERT',
          schema: 'public',
          table: 'buyer_orders'
        },
        async (payload) => {
          console.log('New order received via realtime:', payload);
          const newOrder = payload.new as Order;
          
          // Check if this order belongs to one of our products
          const { data: productData } = await supabase
            .from('products')
            .select('factory_id')
            .eq('id', newOrder.product_id)
            .single();
          
          if (productData && productData.factory_id === user.id) {
            console.log('Order belongs to this factory, adding to list');
            setOrders((prev) => [newOrder, ...prev]);
          }
        }
      )
      .on(
        'postgres_changes',
        {
          event: 'UPDATE',
          schema: 'public',
          table: 'buyer_orders'
        },
        async (payload) => {
          console.log('Order updated via realtime:', payload);
          const updatedOrder = payload.new as Order;
          
          // Check if this order belongs to one of our products
          const { data: productData } = await supabase
            .from('products')
            .select('factory_id')
            .eq('id', updatedOrder.product_id)
            .single();
          
          if (productData && productData.factory_id === user.id) {
            console.log('Order belongs to this factory, updating list');
            setOrders((prev) =>
              prev.map((order) => (order.id === updatedOrder.id ? updatedOrder : order))
            );
          }
        }
      )
      .subscribe((status) => {
        console.log('Orders realtime subscription status:', status);
      });

    return () => {
      console.log('Cleaning up realtime subscriptions');
      supabase.removeChannel(messagesSubscription);
      supabase.removeChannel(ordersSubscription);
    };
  }, [user]);

  // Real-time subscription for active conversation
  useEffect(() => {
    if (!activeConversation) return;
    const supabase = createClient();
    const channel = supabase
      .channel(`conv-${activeConversation}`)
      .on('postgres_changes', {
        event: 'INSERT',
        schema: 'public',
        table: 'messages',
        filter: `conversation_id=eq.${activeConversation}`
      }, () => fetchMessages())
      .subscribe();
    return () => { supabase.removeChannel(channel); };
  }, [activeConversation]);

  // Count-up animation
  useEffect(() => {
    if (stats.totalProducts === 0) return;
    const duration = 1000;
    const steps = 20;
    const interval = duration / steps;
    let current = 0;
    const timer = setInterval(() => {
      current++;
      setAnimatedStats({
        totalProducts: Math.min(Math.round((stats.totalProducts / steps) * current), stats.totalProducts),
        totalRevenue: Math.min((stats.totalRevenue / steps) * current, stats.totalRevenue),
        platformCommission: Math.min((stats.platformCommission / steps) * current, stats.platformCommission),
        pendingOrders: Math.min(Math.round((stats.pendingOrders / steps) * current), stats.pendingOrders),
      });
      if (current >= steps) clearInterval(timer);
    }, interval);
    return () => clearInterval(timer);
  }, [stats]);

  const handleSignOut = async () => {
    const supabase = createClient();
    await supabase.auth.signOut();
    router.push('/login');
  };

  const handleEditProduct = (product: Product) => {
    setEditingProduct(product);
    setEditForm({
      base_price_mad: product.base_price_mad.toString(),
      marketplace_price_mad: product.marketplace_price_mad.toString(),
      moq: product.moq.toString(),
      stock: product.stock.toString(),
      is_on_sale: product.is_on_sale || false,
      sale_price_mad: product.sale_price_mad ? product.sale_price_mad.toString() : '',
      in_stock: product.in_stock !== false
    });
    setShowEditModal(true);
  };

  const handleSaveEdit = async () => {
    if (!editingProduct) return;
    
    try {
      const supabase = createClient();
      const { error } = await supabase
        .from('products')
        .update({
          base_price_mad: parseFloat(editForm.base_price_mad),
          marketplace_price_mad: parseFloat(editForm.marketplace_price_mad),
          moq: parseInt(editForm.moq),
          stock: parseInt(editForm.stock),
          is_on_sale: editForm.is_on_sale,
          sale_price_mad: editForm.is_on_sale ? parseFloat(editForm.sale_price_mad) || 0 : null,
          in_stock: editForm.in_stock
        })
        .eq('id', editingProduct.id);
      
      if (error) {
        console.error('Error updating product:', error);
        return;
      }
      
      // Update local state
      setProducts(products.map(p => 
        p.id === editingProduct.id 
          ? { ...p, ...editForm, base_price_mad: parseFloat(editForm.base_price_mad), marketplace_price_mad: parseFloat(editForm.marketplace_price_mad), moq: parseInt(editForm.moq), stock: parseInt(editForm.stock), is_on_sale: editForm.is_on_sale, sale_price_mad: editForm.is_on_sale ? parseFloat(editForm.sale_price_mad) || 0 : null, in_stock: editForm.in_stock }
          : p
      ));
      
      setShowEditModal(false);
      setEditingProduct(null);
    } catch (error) {
      console.error('Error updating product:', error);
    }
  };

  const handleDeleteProduct = async (productId: string) => {
    if (!confirm('Are you sure you want to delete this product?')) return;
    
    try {
      const supabase = createClient();
      const { error } = await supabase
        .from('products')
        .delete()
        .eq('id', productId);
      
      if (error) {
        console.error('Error deleting product:', error);
        return;
      }
      
      setProducts(products.filter(p => p.id !== productId));
    } catch (error) {
      console.error('Error deleting product:', error);
    }
  };

  const handleImageUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []);
    
    if (productImages.length + files.length > 5) {
      alert('You can upload up to 5 images');
      return;
    }
    
    const validFiles = files.filter(file => {
      if (!file.type.startsWith('image/')) {
        alert(`${file.name} is not an image file`);
        return false;
      }
      if (file.size > 5 * 1024 * 1024) {
        alert(`${file.name} is larger than 5MB`);
        return false;
      }
      return true;
    });
    
    const newImages = [...productImages, ...validFiles];
    setProductImages(newImages);
    
    // Create previews
    const newPreviews = validFiles.map(file => URL.createObjectURL(file));
    setImagePreviews([...imagePreviews, ...newPreviews]);
  };

  const removeImage = (index: number) => {
    const newImages = productImages.filter((_, i) => i !== index);
    const newPreviews = imagePreviews.filter((_, i) => i !== index);
    
    setProductImages(newImages);
    setImagePreviews(newPreviews);
    
    // Revoke object URL to prevent memory leaks
    URL.revokeObjectURL(imagePreviews[index]);
  };

  const handleVideoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const target = e.target as HTMLInputElement;
    const file = target.files?.[0];
    
    if (!file) return;

    const MAX_SIZE = 10 * 1024 * 1024;
    if (file.size > MAX_SIZE) {
      alert(`Video file is too large (${(file.size / (1024 * 1024)).toFixed(1)}MB). Maximum allowed is 10MB.`);
      return;
    }

    try {
      setIsVideoUploading(true);
      setVideoUploadProgress(0);

      const fileName = `${Date.now()}-${file.name}`;
      const filePath = `${user?.id || 'anon'}/${fileName}`;

      const supabase = createClient();

      const uploadFileWithProgress = (): Promise<string> => {
        return new Promise((resolve, reject) => {
          const xhr = new XMLHttpRequest();
          
          xhr.upload.addEventListener('progress', (event) => {
            if (event.lengthComputable) {
              const percent = Math.round((event.loaded / event.total) * 100);
              setVideoUploadProgress(percent);
            }
          });

          xhr.addEventListener('load', async () => {
            if (xhr.status >= 200 && xhr.status < 300) {
              const { data: { publicUrl } } = supabase.storage
                .from('product-videos')
                .getPublicUrl(filePath);
              resolve(publicUrl);
            } else {
              reject(new Error(`Upload failed with status ${xhr.status}`));
            }
          });

          xhr.addEventListener('error', () => {
            reject(new Error('Network error during upload'));
          });

          xhr.addEventListener('abort', () => {
            reject(new Error('Upload aborted'));
          });

          supabase.storage
            .from('product-videos')
            .createSignedUploadUrl(filePath)
            .then(({ data, error }) => {
              if (error || !data) {
                reject(error || new Error('Failed to create upload URL'));
                return;
              }

              xhr.open('PUT', data.signedUrl);
              xhr.setRequestHeader('content-type', file.type);
              xhr.timeout = 120000;
              xhr.send(file);
            })
            .catch(reject);
        });
      };

      const publicUrl = await uploadFileWithProgress();

      setAddForm(prev => ({ ...prev, video_url: publicUrl }));
      setVideoPreview(URL.createObjectURL(file));
      setProductVideo(file);
      setVideoUploadProgress(100);

      console.log('Video uploaded successfully:', publicUrl);
    } catch (error: any) {
      console.error('Error uploading video:', error);
      setVideoUploadProgress(0);
      if (error.name === 'AbortError' || error.message?.includes('timeout')) {
        alert('❌ Upload Failed: Upload timed out. The video may be too large or your connection is slow. Please try a smaller file or check your connection.');
      } else if (error.message?.includes('Network')) {
        alert('❌ Upload Failed: Network error. Please check your connection and try again.');
      } else {
        alert(`❌ Upload Failed: ${error.message || 'Unknown error occurred'}`);
      }
    } finally {
      setIsVideoUploading(false);
    }
  };

  const removeVideo = () => {
    if (videoPreview) {
      URL.revokeObjectURL(videoPreview);
    }
    setProductVideo(null);
    setVideoPreview(null);
    setVideoUploadProgress(0);
  };

  const uploadVideo = async (): Promise<string | null> => {
    if (!productVideo || !user) return null;
    
    const supabase = createClient();
    
    setIsVideoUploading(true);
    setVideoUploadProgress(0);
    
    const filePath = `product-videos/${user.id}/${Date.now()}-${productVideo.name}`;
    
    console.log('Uploading video to path:', filePath);
    
    try {
      const { data, error } = await supabase.storage
        .from('product-videos')
        .upload(filePath, productVideo, {
          cacheControl: '3600',
          upsert: false
        });
      
      if (error) {
        console.error('Error uploading video:', error);
        
        if (error.message?.includes('bucket') || error.message?.includes('not found')) {
          alert('Error: product-videos bucket not found. Please create it in Supabase Storage.');
        } else {
          alert(`Error uploading video: ${error.message}`);
        }
        
        setIsVideoUploading(false);
        return null;
      }
      
      console.log('Video upload successful for:', filePath);
      
      const { data: { publicUrl } } = supabase.storage
        .from('product-videos')
        .getPublicUrl(filePath);
      
      console.log('Video Public URL:', publicUrl);
      
      setVideoUploadProgress(100);
      setIsVideoUploading(false);
      
      return publicUrl;
      
    } catch (uploadError) {
      console.error('Video upload error:', uploadError);
      alert('Error uploading video. Please try again.');
      setIsVideoUploading(false);
      return null;
    }
  };

  const uploadImages = async (): Promise<string[]> => {
    const supabase = createClient();
    const imageUrls: string[] = [];
    
    if (!user) {
      console.error('No user found for upload');
      return imageUrls;
    }
    
    setIsUploading(true);
    setUploadProgress(0);
    
    console.log('Starting image upload for', productImages.length, 'images');
    
    for (let i = 0; i < productImages.length; i++) {
      const file = productImages[i];
      const filePath = `product-images/${user.id}/${Date.now()}-${i}-${file.name}`;
      
      console.log('Uploading image to path:', filePath);
      
      try {
        const { data, error } = await supabase.storage
          .from('product-images')
          .upload(filePath, file, {
            cacheControl: '3600',
            upsert: false
          });
        
        if (error) {
          console.error('Error uploading image:', error);
          continue;
        }
        
        console.log('Upload successful for:', filePath);
        
        const { data: { publicUrl } } = supabase.storage
          .from('product-images')
          .getPublicUrl(filePath);
        
        console.log('Public URL:', publicUrl);
        imageUrls.push(publicUrl);
        
        setUploadProgress(((i + 1) / productImages.length) * 100);
        
      } catch (uploadError) {
        console.error('Upload error:', uploadError);
        continue;
      }
    }
    
    setIsUploading(false);
    console.log('Final image URLs:', imageUrls);
    return imageUrls;
  };

  const handleAddProduct = async () => {
    if (!user) {
      alert('You must be logged in to add a product');
      return;
    }
    if (!addForm.title || !addForm.category || !addForm.base_price_mad || !addForm.moq || !addForm.stock) {
      alert('Please fill in all required fields (Product Name, Category, Price, MOQ, Stock)');
      return;
    }
    
    try {
      const supabase = createClient();
      const basePrice = parseFloat(addForm.base_price_mad);
      const marketplacePrice = basePrice * 1.05;
      
      console.log('Creating product with data:', {
        title: addForm.title,
        base_price_mad: basePrice,
        marketplace_price_mad: marketplacePrice,
        moq: parseInt(addForm.moq),
        stock: parseInt(addForm.stock),
        image_count: productImages.length
      });
      
      let imageUrls: string[] = [];
      if (productImages.length > 0) {
        imageUrls = await uploadImages();
        console.log('Images uploaded successfully:', imageUrls);
      }
      
      let videoUrl: string | null = null;
      if (productVideo) {
        videoUrl = await uploadVideo();
        console.log('Video uploaded successfully:', videoUrl);
      }
      
      const productData = {
        factory_id: user.id,
        title: addForm.title,
        description: addForm.description || null,
        category: addForm.category || null,
        unit: addForm.unit || 'Piece',
        base_price_mad: basePrice,
        marketplace_price_mad: marketplacePrice,
        moq: parseInt(addForm.moq),
        stock: parseInt(addForm.stock),
        image_urls: imageUrls.length > 0 ? imageUrls : null,
        image_url: imageUrls.length > 0 ? imageUrls[0] : null,
        video_url: videoUrl || addForm.video_url || null,
        is_on_sale: addForm.is_on_sale,
        sale_price_mad: addForm.is_on_sale ? parseFloat(addForm.sale_price_mad) || 0 : null,
        in_stock: addForm.in_stock
      };
      
      console.log('Inserting product with data:', productData);
      
      const { data, error } = await supabase
        .from('products')
        .insert(productData)
        .select()
        .single();
      
      if (error) {
        console.error('Error adding product:', error);
        alert(`Error adding product: ${error.message}`);
        return;
      }
      
      console.log('Product created successfully:', data);
      
      setProducts([data, ...products]);
      
      setAddForm({
        title: '',
        description: '',
        category: '',
        base_price_mad: '',
        moq: '',
        stock: '',
        unit: 'Piece',
        video_url: '',
        is_on_sale: false,
        sale_price_mad: '',
        in_stock: true
      });
      setProductImages([]);
      setImagePreviews([]);
      setProductVideo(null);
      setVideoPreview(null);
      setVideoUploadProgress(0);
      setShowAddModal(false);
      
      alert('Product added successfully!');
    } catch (error) {
      console.error('Error adding product:', error);
      alert(`Error adding product: ${error}`);
    }
  };

  const updateOrderStatus = async (orderId: string, currentStatus: string) => {
    const nextStatus = ORDER_STATUS_FLOW[currentStatus];
    if (!nextStatus) return;

    try {
      const supabase = createClient();
      const { error } = await supabase
        .from('buyer_orders')
        .update({ status: nextStatus })
        .eq('id', orderId);

      if (error) {
        console.error('Error updating order status:', error);
        return;
      }

      setOrders(prev => prev.map(o =>
        o.id === orderId ? { ...o, status: nextStatus } : o
      ));
    } catch (error) {
      console.error('Error updating order status:', error);
    }
  };

  const getBestSellingProducts = () => {
    const productSales: { [key: string]: number } = {};
    
    orders.forEach(order => {
      if (productSales[order.product_id]) {
        productSales[order.product_id] += order.quantity;
      } else {
        productSales[order.product_id] = order.quantity;
      }
    });
    
    return products
      .map(product => ({
        ...product,
        totalSold: productSales[product.id] || 0
      }))
      .sort((a, b) => b.totalSold - a.totalSold)
      .slice(0, 5);
  };

  const checkForRelatedOrder = async (message: Message) => {
    if (!user) return;
    
    try {
      const supabase = createClient();
      
      const { data: ordersData, error } = await supabase
        .from('buyer_orders')
        .select('*')
        .eq('buyer_id', message.sender_id)
        .eq('product_id', message.product_id)
        .eq('status', 'pending')
        .order('created_at', { ascending: false })
        .limit(1);
      
      if (error) {
        console.error('Error fetching related order:', error);
        setRelatedOrderForMessage(null);
        return;
      }
      
      if (ordersData && ordersData.length > 0) {
        setRelatedOrderForMessage(ordersData[0]);
      } else {
        setRelatedOrderForMessage(null);
      }
    } catch (error) {
      console.error('Error checking for related order:', error);
      setRelatedOrderForMessage(null);
    }
  };

  const handleSelectConversation = (message: Message) => {
    setSelectedConversation(message);
    checkForRelatedOrder(message);
    loadConversationMessages(message.sender_id, message.product_id);
  };

  const loadConversationMessages = async (buyerId: string, productId: string) => {
    if (!user) return;
    
    setCurrentChatBuyer(buyerId);
    setCurrentChatProduct(productId);
    
    try {
      const supabase = createClient();
      
      const { data, error } = await supabase
        .from('messages')
        .select('*')
        .eq('product_id', productId)
        .or(`and(sender_id.eq.${user.id},receiver_id.eq.${buyerId}),and(sender_id.eq.${buyerId},receiver_id.eq.${user.id})`)
        .order('created_at', { ascending: true });
      
      if (error) {
        console.error('Error loading conversation:', error);
        return;
      }
      
      setChatMessages(data || []);
    } catch (error) {
      console.error('Error loading conversation:', error);
    }
  };

  const handleSendReply = async () => {
    if (!replyContent.trim() || !selectedConversation || !user) return;
    
    try {
      const supabase = createClient();
      
      const { data, error } = await supabase
        .from('messages')
        .insert({
          sender_id: user.id,
          receiver_id: selectedConversation.sender_id,
          product_id: selectedConversation.product_id,
          content: replyContent.trim(),
          created_at: new Date().toISOString()
        })
        .select()
        .single();
      
      if (error) {
        console.error('Error sending reply:', error);
        alert('Failed to send reply');
        return;
      }
      
      setReplyContent('');
      
      if (data) {
        setChatMessages(prev => [...prev, data]);
      }
      
      const { data: messagesData } = await supabase
        .from('messages')
        .select('*')
        .eq('receiver_id', user.id)
        .order('created_at', { ascending: false });
      
      setMessages(messagesData || []);
    } catch (error) {
      console.error('Error sending reply:', error);
    }
  };

  const handleAcceptOffer = async (message: Message) => {
    if (!user || !message.offer_data) return;
    
    try {
      const supabase = createClient();
      
      const { error: updateError } = await supabase
        .from('messages')
        .update({ 
          offer_data: { quantity: message.offer_data.quantity, price_per_unit: message.offer_data.price_per_unit, total_price: message.offer_data.total_price, status: 'accepted' }
        })
        .eq('id', message.id);
      
      if (updateError) {
        console.error('Error updating offer:', updateError);
        alert('Failed to accept offer');
        return;
      }
      
      const { error: orderError } = await supabase
        .from('buyer_orders')
        .insert({
          buyer_id: message.sender_id,
          product_id: message.product_id,
          quantity: message.offer_data.quantity,
          unit_price_paid: message.offer_data.price_per_unit,
          total_amount: message.offer_data.total_price,
          status: 'confirmed',
          created_at: new Date().toISOString()
        });
      
      if (orderError) {
        console.error('Error creating order:', orderError);
        alert('Offer accepted but failed to create order');
        return;
      }
      
      const { data: acceptanceMsg } = await supabase
        .from('messages')
        .insert({
          sender_id: user.id,
          receiver_id: message.sender_id,
          product_id: message.product_id,
          content: `✅ Offer Accepted! Order confirmed for ${message.offer_data.quantity} units at ${message.offer_data.price_per_unit.toFixed(2)} MAD each.`,
          created_at: new Date().toISOString()
        })
        .select()
        .single();
      
      if (acceptanceMsg) {
        setChatMessages(prev => [...prev, acceptanceMsg]);
      }
      
      setChatMessages(prev => prev.map(m => 
        m.id === message.id && m.offer_data
          ? { ...m, offer_data: { quantity: m.offer_data.quantity, price_per_unit: m.offer_data.price_per_unit, total_price: m.offer_data.total_price, status: 'accepted' as const } }
          : m
      ));
      
      const { data: messagesData } = await supabase
        .from('messages')
        .select('*')
        .eq('receiver_id', user.id)
        .order('created_at', { ascending: false });
      
      setMessages(messagesData || []);
      
      const { data: ordersData } = await supabase
        .from('buyer_orders')
        .select(`
          *,
          product:product_id (*)
        `)
        .eq('product.factory_id', user.id)
        .order('created_at', { ascending: false });
      
      setOrders(ordersData || []);
      
    } catch (error) {
      console.error('Error accepting offer:', error);
    }
  };

  const handleRejectOffer = async (message: Message) => {
    if (!user || !message.offer_data) return;
    
    try {
      const supabase = createClient();
      
      const { error } = await supabase
        .from('messages')
        .update({ 
          offer_data: { quantity: message.offer_data.quantity, price_per_unit: message.offer_data.price_per_unit, total_price: message.offer_data.total_price, status: 'rejected' }
        })
        .eq('id', message.id);
      
      if (error) {
        console.error('Error rejecting offer:', error);
        alert('Failed to reject offer');
        return;
      }
      
      const { data: rejectionMsg } = await supabase
        .from('messages')
        .insert({
          sender_id: user.id,
          receiver_id: message.sender_id,
          product_id: message.product_id,
          content: `❌ Offer Rejected. Would you like to negotiate a different price?`,
          created_at: new Date().toISOString()
        })
        .select()
        .single();
      
      if (rejectionMsg) {
        setChatMessages(prev => [...prev, rejectionMsg]);
      }
      
      setChatMessages(prev => prev.map(m => 
        m.id === message.id && m.offer_data
          ? { ...m, offer_data: { quantity: m.offer_data.quantity, price_per_unit: m.offer_data.price_per_unit, total_price: m.offer_data.total_price, status: 'rejected' as const } }
          : m
      ));
      
      setSelectedOfferMessage(message);
      setShowCounterOfferForm(true);
      setCounterOfferQuantity(message.offer_data.quantity);
      setCounterOfferPrice(message.offer_data.price_per_unit);
      
      const { data: messagesData } = await supabase
        .from('messages')
        .select('*')
        .eq('receiver_id', user.id)
        .order('created_at', { ascending: false });
      
      setMessages(messagesData || []);
      
    } catch (error) {
      console.error('Error rejecting offer:', error);
    }
  };

  const handleSendCounterOffer = async () => {
    if (!selectedOfferMessage || !user || counterOfferPrice <= 0) return;
    
    try {
      const supabase = createClient();
      
      const totalPrice = counterOfferPrice * counterOfferQuantity;
      const counterContent = `🔄 COUNTER OFFER: ${counterOfferQuantity} units at ${counterOfferPrice.toFixed(2)} MAD each = ${totalPrice.toFixed(2)} MAD total`;
      
      const { data, error } = await supabase
        .from('messages')
        .insert({
          sender_id: user.id,
          receiver_id: selectedOfferMessage.sender_id,
          product_id: selectedOfferMessage.product_id,
          content: counterContent,
          message_type: 'counter_offer',
          offer_data: {
            quantity: counterOfferQuantity,
            price_per_unit: counterOfferPrice,
            total_price: totalPrice,
            status: 'pending'
          },
          created_at: new Date().toISOString()
        })
        .select()
        .single();
      
      if (error) {
        console.error('Error sending counter offer:', error);
        alert('Failed to send counter offer');
        return;
      }
      
      setShowCounterOfferForm(false);
      setSelectedOfferMessage(null);
      setCounterOfferQuantity(1);
      setCounterOfferPrice(0);
      
      if (data) {
        setChatMessages(prev => [...prev, data]);
      }
      
      const { data: messagesData } = await supabase
        .from('messages')
        .select('*')
        .eq('receiver_id', user.id)
        .order('created_at', { ascending: false });
      
      setMessages(messagesData || []);
      
    } catch (error) {
      console.error('Error sending counter offer:', error);
    }
  };

  const fetchConversations = async () => {
    if (!user) return;
    const supabase = createClient();
    const { data } = await supabase
      .from('conversations')
      .select(`*, products:product_id(title), profiles:buyer_id(company_name)`)
      .eq('factory_id', user.id)
      .order('created_at', { ascending: false });
    if (data) setConversations(data);
  };

  const fetchMessages = async () => {
    if (!activeConversation) return;
    const supabase = createClient();
    const { data } = await supabase
      .from('messages')
      .select('*')
      .eq('conversation_id', activeConversation)
      .order('created_at', { ascending: true });
    if (data) setChatMessages(data);
  };

  const handleSendText = async () => {
    if (!textMessage.trim() || !activeConversation || !user) return;
    const supabase = createClient();
    const { data: { session } } = await supabase.auth.getSession();
    if (!session) return;
    await supabase.from('messages').insert({
      conversation_id: activeConversation,
      sender_id: session.user.id,
      type: 'text',
      content: textMessage.trim()
    });
    setTextMessage('');
    fetchMessages();
  };

  const handleAcceptRFQFromChat = async (rfqId: string | undefined, data: any) => {
    if (!user) return;
    const supabase = createClient();
    const comm = getCommissionPerUnit(data.quantity);
    const total = data.proposed_price * data.quantity;
    const platformCommission = comm * data.quantity;

    await supabase.from('rfq_requests').update({ status: 'accepted' }).eq('id', rfqId);

    const { data: order } = await supabase.from('buyer_orders').insert({
      buyer_id: '',
      product_id: data.product_id,
      quantity: data.quantity,
      unit_price_paid: data.proposed_price,
      total_amount: total,
      platform_commission: platformCommission,
      status: 'confirmed',
      payment_status: 'unpaid',
      payment_method: 'pending'
    }).select().single();

    // We need the buyer_id from the conversation
    const { data: conv } = await supabase.from('conversations').select('buyer_id').eq('id', activeConversation).single();
    if (conv) {
      await supabase.from('buyer_orders').update({ buyer_id: conv.buyer_id }).eq('id', order.id);
    }

    await supabase.from('messages').insert({
      conversation_id: activeConversation,
      sender_id: user.id,
      type: 'order_card',
      content: JSON.stringify({
        order_id: order.id,
        quantity: data.quantity,
        total: total.toFixed(2),
        commission: platformCommission.toFixed(2),
        payment_status: 'unpaid'
      })
    });

    fetchMessages();
  };

  const handleRejectRFQFromChat = async (rfqId: string | undefined) => {
    if (!user) return;
    const supabase = createClient();
    await supabase.from('rfq_requests').update({ status: 'rejected' }).eq('id', rfqId);
    fetchMessages();
  };

  const openCounterForm = (rfqId: string) => {
    setCounterRfqId(rfqId);
    setCounterPriceInput('');
    setCounterMessageInput('');
    setShowCounterForm(true);
  };

  const handleSendCounterFromChat = async () => {
    if (!counterRfqId || !counterPriceInput || !user || !activeConversation) return;
    const supabase = createClient();
    
    // Get the original RFQ data
    const { data: rfq } = await supabase.from('rfq_requests').select('*').eq('id', counterRfqId).single();
    if (!rfq) return;

    await supabase.from('rfq_requests').update({
      status: 'countered',
      counter_price: parseFloat(counterPriceInput),
      counter_message: counterMessageInput
    }).eq('id', counterRfqId);

    await supabase.from('messages').insert({
      conversation_id: activeConversation,
      sender_id: user.id,
      type: 'counter_card',
      rfq_id: counterRfqId,
      content: JSON.stringify({
        rfq_id: counterRfqId,
        original_price: rfq.proposed_price,
        counter_price: parseFloat(counterPriceInput),
        counter_message: counterMessageInput,
        quantity: rfq.quantity,
        product_id: rfq.product_id,
        rfq_status: 'countered'
      })
    });

    setShowCounterForm(false);
    setCounterRfqId(null);
    fetchMessages();
  };

  // RFQ Handler Functions
  const fetchRFQs = async () => {
    if (!user) return;
    const supabase = createClient();
    const { data } = await supabase
      .from('rfq_requests')
      .select(`
        *,
        products!inner (factory_id, title, base_price_mad, marketplace_price_mad),
        profiles!buyer_id (company_name, contact_email)
      `)
      .eq('products.factory_id', user.id)
      .order('created_at', { ascending: false });
    if (data) setRfqRequests(data);
  };

  const handleAcceptRFQ = async (rfq: RFQRequest) => {
    if (!user) return;
    const supabase = createClient();

    await supabase
      .from('rfq_requests')
      .update({ status: 'accepted', factory_response: 'accepted' })
      .eq('id', rfq.id);

    const comm = getCommissionPerUnit(rfq.quantity);
    const { data: order } = await supabase
      .from('buyer_orders')
      .insert({
        buyer_id: rfq.buyer_id,
        product_id: rfq.product_id,
        quantity: rfq.quantity,
        unit_price_paid: rfq.proposed_price,
        total_amount: rfq.proposed_price * rfq.quantity,
        platform_commission: comm * rfq.quantity,
        status: 'confirmed',
        payment_method: 'pending'
      })
      .select()
      .single();

    await supabase
      .from('notifications')
      .insert({
        user_id: rfq.buyer_id,
        type: 'rfq_accepted',
        rfq_id: rfq.id,
        order_id: order?.id,
        message: `Votre demande de devis a été acceptée ! Commande #${order?.id?.slice(0, 8) || ''} confirmée.`
      });

    fetchRFQs();
  };

  const handleRejectRFQ = async (rfq: RFQRequest) => {
    if (!user) return;
    const supabase = createClient();

    await supabase
      .from('rfq_requests')
      .update({ status: 'rejected', factory_response: 'rejected' })
      .eq('id', rfq.id);

    await supabase
      .from('notifications')
      .insert({
        user_id: rfq.buyer_id,
        type: 'rfq_rejected',
        rfq_id: rfq.id,
        message: 'Votre demande de devis a été refusée par le fournisseur.'
      });

    fetchRFQs();
  };

  const handleCounterRFQ = async (rfq: RFQRequest, counterPrice: number, counterMessage: string) => {
    if (!user) return;
    const supabase = createClient();

    await supabase
      .from('rfq_requests')
      .update({
        status: 'countered',
        counter_price: counterPrice,
        counter_message: counterMessage,
        factory_response: 'countered'
      })
      .eq('id', rfq.id);

    await supabase
      .from('notifications')
      .insert({
        user_id: rfq.buyer_id,
        type: 'rfq_countered',
        rfq_id: rfq.id,
        message: `Le fournisseur a fait une contre-offre : ${counterPrice} MAD — "${counterMessage}"`
      });

    setActiveCounterRfqId(null);
    setCounterInputs(prev => { const n = { ...prev }; delete n[rfq.id]; return n; });
    fetchRFQs();
  };

  const openRFQCounterForm = (rfq: RFQRequest) => {
    setActiveCounterRfqId(rfq.id);
    setCounterInputs(prev => ({
      ...prev,
      [rfq.id]: { price: rfq.proposed_price.toString(), message: '' }
    }));
  };

  const renderHome = () => {
    const statsCards = [
      { label: 'Total Products', value: animatedStats.totalProducts, sublabel: 'Active products' },
      { label: 'Votre revenu net', value: `${animatedStats.totalRevenue.toFixed(2)} MAD`, sublabel: 'après commission' },
      { label: 'Commission retenue', value: `${animatedStats.platformCommission.toFixed(2)} MAD`, sublabel: 'par la plateforme' },
      { label: 'Pending Orders', value: animatedStats.pendingOrders, sublabel: 'Awaiting action' },
    ];

    const monthlyData = Array.from({ length: 12 }, (_, i) => ({
      month: ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'][i],
      revenue: confirmedOrders
        ?.filter(o => {
          const d = new Date(o.created_at);
          return d.getMonth() === i;
        })
        ?.reduce((sum, o) => sum + o.total_amount, 0) ?? 0
    }));

    const bestSellers = getBestSellingProducts();

    return (
      <div className="p-8">
        {/* Quick Actions */}
        <div className="grid grid-cols-3 gap-3 mb-6">
          <button onClick={() => setShowAddModal(true)}
            className="flex items-center gap-2 p-3 rounded-xl bg-green-500/10 border border-green-500/20 hover:bg-green-500/20 transition text-green-400 text-sm font-medium">
            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 6v6m0 0v6m0-6h6m-6 0H6"/></svg>
            + Ajouter produit
          </button>
          <button onClick={() => setActiveSection('rfq')}
            className="flex items-center gap-2 p-3 rounded-xl bg-white/5 border border-white/10 hover:bg-white/10 transition text-white/60 text-sm">
            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z"/></svg>
            Voir RFQs
          </button>
          <button onClick={() => setActiveSection('orders')}
            className="flex items-center gap-2 p-3 rounded-xl bg-white/5 border border-white/10 hover:bg-white/10 transition text-white/60 text-sm">
            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M16 11V7a4 4 0 00-8 0v4M5 9h14l1 12H4L5 9z"/></svg>
            Mes commandes
          </button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4 mb-8">
          {statsCards.map((card, i) => (
            <div
              key={card.label}
              className="rounded-2xl bg-[#161616] border border-[#1f1f1f] p-6 hover:border-green-500/20 transition-all duration-300 shadow-lg shadow-green-500/5"
              style={{ animation: `fadeSlideIn 0.5s ease ${i * 0.1}s both` }}
            >
              <div className="flex justify-between items-start mb-4">
                <span className="text-sm text-gray-500">{card.label}</span>
                <span className="text-xs text-green-400 bg-green-400/10 px-2 py-0.5 rounded-full">↑ live</span>
              </div>
              <p className="text-3xl font-bold text-white">{card.value}</p>
              <p className="text-xs text-gray-600 mt-2">{card.sublabel}</p>
            </div>
          ))}
        </div>

        <div className="rounded-2xl bg-[#161616] border border-[#1f1f1f] p-6 mb-8 shadow-lg shadow-green-500/5">
          <h3 className="text-lg font-semibold text-white mb-6">Sales Overview</h3>
          <ResponsiveContainer width="100%" height={300}>
            <AreaChart data={monthlyData}>
              <defs>
                <linearGradient id="colorRevenue" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="#4ade80" stopOpacity={0.3} />
                  <stop offset="95%" stopColor="#4ade80" stopOpacity={0} />
                </linearGradient>
              </defs>
              <XAxis dataKey="month" axisLine={false} tickLine={false} tick={{ fill: '#6b7280', fontSize: 12 }} />
              <YAxis axisLine={false} tickLine={false} tick={{ fill: '#6b7280', fontSize: 12 }} />
              <Tooltip contentStyle={{ background: '#161616', border: '1px solid #1f1f1f', borderRadius: 8 }} />
              <Area type="monotone" dataKey="revenue" stroke="#4ade80" fill="url(#colorRevenue)" strokeWidth={2} dot={false} />
            </AreaChart>
          </ResponsiveContainer>
        </div>

        <div className="rounded-2xl bg-[#161616] border border-[#1f1f1f] p-6 shadow-lg shadow-green-500/5">
          <h3 className="text-lg font-semibold text-white mb-6">Best Selling Products</h3>
          {bestSellers.length === 0 ? (
            <p className="text-gray-500 text-sm">No sales data yet.</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full">
                <thead>
                  <tr className="text-xs text-gray-600 uppercase tracking-wider">
                    <th className="text-left pb-4 font-medium">#</th>
                    <th className="text-left pb-4 font-medium">Product</th>
                    <th className="text-left pb-4 font-medium">Category</th>
                    <th className="text-right pb-4 font-medium">Price</th>
                    <th className="text-right pb-4 font-medium">MOQ</th>
                    <th className="text-right pb-4 font-medium">Units Sold</th>
                  </tr>
                </thead>
                <tbody>
                  {bestSellers.map((product, i) => (
                    <tr key={product.id} className="border-t border-[#1f1f1f] hover:bg-white/[0.02] transition-colors">
                      <td className="py-3">
                        <span className="w-7 h-7 rounded-full bg-green-500/10 text-green-400 text-xs font-bold flex items-center justify-center">{i + 1}</span>
                      </td>
                      <td className="py-3 text-sm text-white">{product.title}</td>
                      <td className="py-3 text-sm text-gray-500">{product.category || '—'}</td>
                      <td className="py-3 text-sm text-white text-right">{product.marketplace_price_mad.toFixed(2)} MAD</td>
                      <td className="py-3 text-sm text-gray-500 text-right">{product.moq}</td>
                      <td className="py-3 text-sm text-gray-500 text-right">{product.totalSold}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>
    );
  };

  const renderProducts = () => (
    <div className="p-8">
      <div className="flex justify-between items-center mb-6">
        <h2 className="text-xl font-bold text-white">My Products</h2>
        <button
          onClick={() => setShowAddModal(true)}
          className="flex items-center space-x-2 px-6 py-2.5 rounded-xl font-semibold text-sm bg-gradient-to-r from-green-500 to-green-600 hover:from-green-400 hover:to-green-500 active:scale-95 transition-all duration-200 shadow-lg shadow-green-500/20 hover:shadow-green-500/40 text-white"
        >
          <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
          </svg>
          <span>Add Product</span>
        </button>
      </div>
      
      <div className="bg-[#161616] border border-[#1f1f1f] rounded-2xl overflow-hidden shadow-lg shadow-green-500/5">
        <table className="w-full">
          <thead className="bg-white/5">
            <tr>
              <th className="px-6 py-3 text-left text-gray-500 text-xs uppercase tracking-wider">Product</th>
              <th className="px-6 py-3 text-left text-gray-500 text-xs uppercase tracking-wider">Base Price</th>
              <th className="px-6 py-3 text-left text-gray-500 text-xs uppercase tracking-wider">Market Price</th>
              <th className="px-6 py-3 text-left text-gray-500 text-xs uppercase tracking-wider">MOQ</th>
              <th className="px-6 py-3 text-left text-gray-500 text-xs uppercase tracking-wider">Stock</th>
              <th className="px-6 py-3 text-left text-gray-500 text-xs uppercase tracking-wider">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#1f1f1f]">
            {products.map((product) => (
              <tr key={product.id} className="hover:bg-white/5">
                <td className="px-6 py-4 text-gray-400 text-sm">
                  <div className="flex items-center space-x-3">
                    {product.image_url ? (
                      <img src={product.image_url} alt={product.title} className="w-10 h-10 object-cover rounded" />
                    ) : (
                      <div className="w-10 h-10 bg-white/10 rounded flex items-center justify-center text-gray-600 text-xs">
                        No img
                      </div>
                    )}
                    <span>{product.title}</span>
                  </div>
                </td>
                <td className="px-6 py-4 text-gray-400 text-sm">{product.base_price_mad.toFixed(2)} MAD</td>
                <td className="px-6 py-4 text-gray-400 text-sm">{product.marketplace_price_mad.toFixed(2)} MAD</td>
                <td className="px-6 py-4 text-gray-400 text-sm">{product.moq}</td>
                <td className="px-6 py-4 text-gray-400 text-sm">{product.stock}</td>
                <td className="px-6 py-4 text-sm">
                  <button
                    onClick={() => handleEditProduct(product)}
                    className="text-green-400 hover:text-green-300 mr-4"
                  >
                    Edit
                  </button>
                  <button
                    onClick={() => handleDeleteProduct(product.id)}
                    className="text-red-400 hover:text-red-300"
                  >
                    Delete
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );

  const renderMarketplace = () => (
    <div className="p-8">
      <h2 className="text-xl font-bold text-white mb-6">Marketplace</h2>
      
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
        {products.map((product) => (
          <div key={product.id} className="bg-[#161616] border border-[#1f1f1f] rounded-2xl overflow-hidden hover:border-green-500/30 hover:shadow-green-500/10 transition-all duration-300 shadow-lg shadow-green-500/5">
            <div className="aspect-square bg-white/5 relative overflow-hidden">
              {(product.image_urls && product.image_urls.length > 0) || product.image_url ? (
                <div className="flex overflow-x-auto h-full snap-x snap-mandatory scrollbar-hide">
                  {(product.image_urls || [product.image_url]).filter(Boolean).map((url, idx) => (
                    <div key={idx} className="flex-shrink-0 w-full h-full snap-center">
                      <img 
                        src={url} 
                        alt={`${product.title} - ${idx + 1}`} 
                        className="w-full h-full object-cover"
                      />
                    </div>
                  ))}
                </div>
              ) : (
                <div className="w-full h-full flex items-center justify-center text-gray-600">
                  No image
                </div>
              )}
              {product.image_urls && product.image_urls.length > 1 && (
                <div className="absolute bottom-2 right-2 bg-black/70 text-white text-xs px-2 py-1 rounded-full">
                  {product.image_urls.length} photos
                </div>
              )}
            </div>
            <div className="p-4">
              <h3 className="text-white font-medium mb-2 line-clamp-2">{product.title}</h3>
              <div className="mb-2">
                <div className="text-gray-500 line-through text-sm">{product.base_price_mad.toFixed(2)} MAD</div>
                <div className="text-xl font-bold text-green-400">{product.marketplace_price_mad.toFixed(2)} MAD</div>
              </div>
              <div className="mb-3">
                <span className="bg-green-500/20 text-green-400 text-xs px-2 py-1 rounded">MOQ: {product.moq}</span>
              </div>
            </div>
          </div>
        ))}
      </div>
    </div>
  );

  const renderMessages = () => {
    return (
      <div className="flex h-[calc(100vh-120px)]" style={{ background: '#0d0d0d' }}>
        {/* LEFT: Conversation List */}
        <div className="w-72 shrink-0 border-r overflow-y-auto" style={{ borderColor: '#1f1f1f', background: '#111111' }}>
          <div className="p-4 border-b" style={{ borderColor: '#1f1f1f' }}>
            <h3 className="text-sm font-bold text-white">Conversations</h3>
          </div>
          {conversations.length === 0 ? (
            <div className="p-4 text-xs text-center" style={{ color: '#6b7280' }}>Aucune conversation</div>
          ) : (
            conversations.map(conv => (
              <div key={conv.id} onClick={() => { setActiveConversation(conv.id); fetchMessages(); }}
                style={activeConversation === conv.id ? { background: '#1a0b2e22', borderLeft: '2px solid #7c3aed' } : { borderLeft: '2px solid transparent' }}
                className="p-4 cursor-pointer hover:bg-white/5 transition">
                <p className="font-semibold text-white text-sm truncate">{conv.products?.title || 'Product'}</p>
                <p className="text-xs" style={{ color: '#6b7280' }}>{conv.profiles?.company_name || 'Buyer'}</p>
              </div>
            ))
          )}
        </div>

        {/* RIGHT: Chat */}
        <div className="flex-1 flex flex-col" style={{ background: '#0d0d0d' }}>
          {!activeConversation ? (
            <div className="flex-1 flex items-center justify-center">
              <p style={{ color: '#6b7280' }} className="text-sm">Sélectionnez une conversation</p>
            </div>
          ) : (
            <>
              <div className="flex-1 overflow-y-auto p-6 space-y-4">
                {chatMessages.length === 0 && (
                  <div className="text-center py-8"><p style={{ color: '#6b7280' }} className="text-sm">Aucun message</p></div>
                )}
                {chatMessages.map(msg => {
                  const isMe = msg.sender_id === user?.id;

                  if (msg.type === 'text') {
                    return (
                      <div key={msg.id} className={`flex ${isMe ? 'justify-end' : 'justify-start'}`}>
                        <div style={{
                          background: isMe ? 'linear-gradient(135deg, #7c3aed, #ec4899)' : '#161616',
                          border: isMe ? 'none' : '1px solid #1f1f1f'
                        }} className="px-4 py-2.5 rounded-2xl max-w-sm text-sm text-white">
                          {msg.content}
                        </div>
                      </div>
                    );
                  }

                  if (msg.type === 'rfq_card') {
                    let data = {};
                    try { data = JSON.parse(msg.content); } catch {}
                    const d = data as any;
                    return (
                      <div key={msg.id} className={`flex ${isMe ? 'justify-end' : 'justify-start'}`}>
                        <div style={{ background: '#161616', border: '1px solid #7c3aed44', maxWidth: '340px', width: '100%' }}
                          className="rounded-2xl p-4">
                          <div className="flex items-center gap-2 mb-3">
                            <span style={{ background: 'linear-gradient(135deg, #7c3aed22, #ec489922)', color: '#a78bfa' }}
                              className="text-xs px-2 py-0.5 rounded-full border border-purple-500/30">📋 Demande de devis</span>
                          </div>
                          <p className="text-white font-semibold mb-3">{d.product_title}</p>
                          <div style={{ background: '#111111', borderRadius: '12px' }} className="p-3 mb-3 space-y-2 text-sm">
                            <div className="flex justify-between">
                              <span style={{ color: '#6b7280' }}>Quantité</span>
                              <span className="text-white font-medium">{d.quantity} unités</span>
                            </div>
                            <div className="flex justify-between">
                              <span style={{ color: '#6b7280' }}>Prix proposé</span>
                              <span style={{ color: '#a78bfa' }} className="font-bold">{d.proposed_price} MAD/u</span>
                            </div>
                            <div className="flex justify-between border-t border-white/5 pt-2">
                              <span style={{ color: '#6b7280' }}>Total estimé</span>
                              <span className="text-white font-bold">{(d.proposed_price * d.quantity).toFixed(2)} MAD</span>
                            </div>
                          </div>
                          {d.message && <p style={{ color: '#6b7280', fontStyle: 'italic' }} className="text-xs mb-3">"{d.message}"</p>}
                          {!isMe && userRole === 'factory' && (
                            <div className="flex gap-2">
                              <button onClick={() => handleAcceptRFQFromChat(msg.rfq_id, d)}
                                style={{ background: 'linear-gradient(135deg, #059669, #10b981)' }}
                                className="flex-1 py-2 rounded-xl text-white text-sm font-bold active:scale-95 transition">✅ Accepter</button>
                              <button onClick={() => openCounterForm(msg.rfq_id)}
                                style={{ background: 'linear-gradient(135deg, #7c3aed, #ec4899)' }}
                                className="flex-1 py-2 rounded-xl text-white text-sm font-bold active:scale-95 transition">🔄 Contre-offre</button>
                              <button onClick={() => handleRejectRFQFromChat(msg.rfq_id)}
                                style={{ background: '#ef444422', border: '1px solid #ef444444', color: '#ef4444' }}
                                className="px-3 py-2 rounded-xl text-sm font-bold active:scale-95 transition">✕</button>
                            </div>
                          )}
                        </div>
                      </div>
                    );
                  }

                  if (msg.type === 'counter_card') {
                    let data = {};
                    try { data = JSON.parse(msg.content); } catch {}
                    const d = data as any;
                    return (
                      <div key={msg.id} className="flex justify-start">
                        <div style={{ background: '#161616', border: '1px solid #f59e0b44', maxWidth: '340px', width: '100%' }}
                          className="rounded-2xl p-4">
                          <span style={{ color: '#f59e0b' }} className="text-xs font-bold">🔄 Contre-offre</span>
                          <div style={{ background: '#111111' }} className="rounded-xl p-3 my-3 space-y-2 text-sm">
                            <div className="flex justify-between">
                              <span style={{ color: '#6b7280' }}>Votre prix</span>
                              <span style={{ color: '#6b7280', textDecoration: 'line-through' }}>{d.original_price} MAD</span>
                            </div>
                            <div className="flex justify-between">
                              <span style={{ color: '#6b7280' }}>Nouveau prix</span>
                              <span style={{ color: '#f59e0b' }} className="font-bold">{d.counter_price} MAD/u</span>
                            </div>
                            <div className="flex justify-between border-t border-white/5 pt-2">
                              <span style={{ color: '#6b7280' }}>Total</span>
                              <span className="text-white font-bold">{(d.counter_price * d.quantity).toFixed(2)} MAD</span>
                            </div>
                          </div>
                          {d.counter_message && <p style={{ color: '#94a3b8', fontStyle: 'italic' }} className="text-xs mb-3">"{d.counter_message}"</p>}
                        </div>
                      </div>
                    );
                  }

                  if (msg.type === 'order_card') {
                    let data = {};
                    try { data = JSON.parse(msg.content); } catch {}
                    const d = data as any;
                    return (
                      <div key={msg.id} className="flex justify-center">
                        <div style={{ background: '#161616', border: '1px solid #10b98144', maxWidth: '340px', width: '100%' }}
                          className="rounded-2xl p-4">
                          <div className="flex items-center gap-2 mb-3">
                            <span className="text-green-400 text-lg">✅</span>
                            <span style={{ color: '#10b981' }} className="font-bold text-sm">Commande Confirmée</span>
                          </div>
                          <div style={{ background: '#111111' }} className="rounded-xl p-3 mb-4 space-y-2 text-sm">
                            <div className="flex justify-between">
                              <span style={{ color: '#6b7280' }}>Commande</span>
                              <span style={{ color: '#94a3b8' }} className="font-mono text-xs">#{d.order_id?.slice(0,8)}</span>
                            </div>
                            <div className="flex justify-between">
                              <span style={{ color: '#6b7280' }}>Quantité</span>
                              <span className="text-white">{d.quantity} unités</span>
                            </div>
                            <div className="flex justify-between">
                              <span style={{ color: '#6b7280' }}>Commission</span>
                              <span style={{ color: '#a78bfa' }}>{d.commission} MAD</span>
                            </div>
                            <div className="flex justify-between border-t border-white/5 pt-2">
                              <span style={{ color: '#6b7280' }}>Total</span>
                              <span style={{ color: '#10b981' }} className="font-bold text-base">{d.total} MAD</span>
                            </div>
                          </div>
                          {d.payment_status === 'paid' && (
                            <div style={{ color: '#10b981', background: '#10b98111' }} className="text-center py-2 rounded-xl text-sm font-bold">✅ Payé</div>
                          )}
                        </div>
                      </div>
                    );
                  }

                  return null;
                })}
              </div>

              {/* Text input */}
              <div style={{ borderTop: '1px solid #1f1f1f' }} className="p-4 flex gap-3">
                <input value={textMessage} onChange={e => setTextMessage(e.target.value)}
                  onKeyDown={e => e.key === 'Enter' && handleSendText()}
                  placeholder="Écrire un message..." style={{ background: '#161616', border: '1px solid #1f1f1f', color: '#f1f5f9' }}
                  className="flex-1 rounded-xl px-4 py-2.5 text-sm outline-none focus:border-purple-500 transition" />
                <button onClick={handleSendText}
                  style={{ background: 'linear-gradient(135deg, #7c3aed, #ec4899)' }}
                  className="px-5 py-2.5 rounded-xl text-white font-bold text-sm active:scale-95 transition">➤</button>
              </div>
            </>
          )}
        </div>

        {/* Counter Offer Modal */}
        {showCounterForm && (
          <div className="fixed inset-0 z-50 flex items-center justify-center" style={{ background: 'rgba(8,11,20,0.95)' }}>
            <div style={{ background: '#161616', border: '1px solid #1f1f1f' }} className="rounded-3xl p-6 max-w-sm w-full">
              <h3 className="text-white font-bold text-lg mb-4">🔄 Contre-offre</h3>
              <div className="space-y-3">
                <div>
                  <label className="block text-xs font-medium mb-1" style={{ color: '#6b7280' }}>Votre prix (MAD/u)</label>
                  <input type="number" value={counterPriceInput} onChange={e => setCounterPriceInput(e.target.value)}
                    style={{ background: '#111111', border: '1px solid #1f1f1f', color: '#f1f5f9' }}
                    className="w-full px-4 py-2 rounded-xl outline-none focus:border-purple-500" />
                </div>
                <div>
                  <label className="block text-xs font-medium mb-1" style={{ color: '#6b7280' }}>Message</label>
                  <textarea value={counterMessageInput} onChange={e => setCounterMessageInput(e.target.value)}
                    style={{ background: '#111111', border: '1px solid #1f1f1f', color: '#f1f5f9' }}
                    className="w-full px-4 py-2 rounded-xl outline-none focus:border-purple-500 resize-none" rows={3} />
                </div>
              </div>
              <div className="flex gap-3 mt-6">
                <button onClick={() => setShowCounterForm(false)}
                  style={{ border: '1px solid #1f1f1f', color: '#6b7280' }}
                  className="flex-1 py-2.5 rounded-xl text-sm font-medium hover:bg-white/5">Annuler</button>
                <button onClick={handleSendCounterFromChat}
                  style={{ background: 'linear-gradient(135deg, #7c3aed, #ec4899)' }}
                  className="flex-1 py-2.5 rounded-xl text-white text-sm font-bold">Envoyer contre-offre</button>
              </div>
            </div>
          </div>
        )}
      </div>
    );
  };

  const renderRFQ = () => {
    const pendingRFQs = rfqRequests.filter(r => r.status === 'pending');
    const respondedRFQs = rfqRequests.filter(r => r.status !== 'pending');

    return (
      <div className="p-8">
        <h2 className="text-xl font-bold text-white mb-6">Quote Requests (RFQ)</h2>
        
        <div className="mb-8">
          <h3 className="text-lg font-semibold text-white mb-4 flex items-center">
            <span className="w-3 h-3 bg-green-500 rounded-full mr-2"></span>
            Pending Requests ({pendingRFQs.length})
          </h3>
          
          {pendingRFQs.length === 0 ? (
            <div className="bg-[#161616] border border-[#1f1f1f] rounded-2xl p-8 text-center shadow-lg shadow-green-500/5">
              <svg className="mx-auto h-12 w-12 text-gray-500 mb-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
              </svg>
              <p className="text-gray-500">No pending quote requests</p>
            </div>
          ) : (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
              {pendingRFQs.map((rfq) => (
                <div key={rfq.id} className="bg-[#161616] border border-[#1f1f1f] rounded-2xl p-4 shadow-lg shadow-green-500/5">
                  <div className="flex justify-between items-start mb-4">
                    <div>
                      <h4 className="font-semibold text-white">{rfq.products?.title || 'Unknown Product'}</h4>
                      <p className="text-sm text-gray-500">
                        From: {rfq.profiles?.company_name || rfq.profiles?.contact_email || 'Unknown Buyer'}
                      </p>
                      <p className="text-xs text-gray-600 mt-1">
                        {new Date(rfq.created_at).toLocaleDateString()}
                      </p>
                    </div>
                    <span className="px-3 py-1 bg-green-600 text-white text-xs rounded-full">
                      Pending
                    </span>
                  </div>
                  
                  <div className="space-y-2 mb-4">
                    <div className="flex justify-between text-sm">
                      <span className="text-gray-500">Product:</span>
                      <span className="text-white font-medium">{rfq.products?.title || 'Unknown'}</span>
                    </div>
                    <div className="flex justify-between text-sm">
                      <span className="text-gray-500">Buyer:</span>
                      <span className="text-white font-medium">{rfq.profiles?.company_name || rfq.profiles?.contact_email || 'Unknown'}</span>
                    </div>
                    <div className="flex justify-between text-sm">
                      <span className="text-gray-500">Quantity:</span>
                      <span className="text-white font-medium">{rfq.quantity} units</span>
                    </div>
                    <div className="flex justify-between text-sm">
                      <span className="text-gray-500">Proposed Price:</span>
                      <span className="text-white font-medium">{rfq.proposed_price.toFixed(2)} MAD/unit</span>
                    </div>
                    <div className="flex justify-between text-sm border-t border-[#1f1f1f] pt-2">
                      <span className="text-gray-500">Total Value:</span>
                      <span className="text-green-400 font-bold">{(rfq.quantity * rfq.proposed_price).toFixed(2)} MAD</span>
                    </div>
                    <div className="flex justify-between text-sm">
                      <span className="text-yellow-400">Platform Commission:</span>
                      <span className="text-yellow-400 font-medium">{getCommissionPerUnit(rfq.quantity).toFixed(2)} MAD/unit</span>
                    </div>
                  </div>
                  
                  {rfq.message && (
                    <div className="bg-white/5 rounded-xl p-3 mb-4">
                      <p className="text-xs text-gray-600 mb-1">Buyer Message:</p>
                      <p className="text-sm text-gray-400">{rfq.message}</p>
                    </div>
                  )}
                  
                  {activeCounterRfqId === rfq.id ? (
                    <div className="space-y-3 mb-4 p-4 bg-white/5 rounded-xl border border-[#1f1f1f]">
                      <h4 className="text-sm font-semibold text-green-400">Counter Offer</h4>
                      <div>
                        <label className="block text-xs text-gray-500 mb-1">Your Price (MAD/unit)</label>
                        <input
                          type="number"
                          value={counterInputs[rfq.id]?.price || ''}
                          onChange={(e) => setCounterInputs(prev => ({
                            ...prev,
                            [rfq.id]: { ...prev[rfq.id], price: e.target.value }
                          }))}
                          className="w-full px-3 py-2 bg-white/5 border border-[#1f1f1f] rounded-xl text-white text-sm focus:outline-none focus:border-green-500 placeholder-gray-600"
                          placeholder="0.00"
                          step="0.01"
                          min="0"
                        />
                      </div>
                      <div>
                        <label className="block text-xs text-gray-500 mb-1">Message (Optional)</label>
                        <textarea
                          value={counterInputs[rfq.id]?.message || ''}
                          onChange={(e) => setCounterInputs(prev => ({
                            ...prev,
                            [rfq.id]: { ...prev[rfq.id], message: e.target.value }
                          }))}
                          className="w-full px-3 py-2 bg-white/5 border border-[#1f1f1f] rounded-xl text-white text-sm resize-none focus:outline-none focus:border-green-500 placeholder-gray-600"
                          rows={2}
                          placeholder="Explain your counter offer..."
                        />
                      </div>
                      <div className="flex space-x-2">
                        <button
                          onClick={() => handleCounterRFQ(rfq, parseFloat(counterInputs[rfq.id]?.price || '0'), counterInputs[rfq.id]?.message || '')}
                          disabled={!counterInputs[rfq.id]?.price || parseFloat(counterInputs[rfq.id]?.price || '0') <= 0}
                          className="flex-1 py-2.5 rounded-xl font-semibold text-sm bg-gradient-to-r from-green-500 to-green-600 hover:from-green-400 hover:to-green-500 active:scale-95 transition-all duration-200 shadow-lg shadow-green-500/20 hover:shadow-green-500/40 text-white disabled:opacity-50 disabled:cursor-not-allowed"
                        >
                          Send Counter
                        </button>
                        <button
                          onClick={() => { setActiveCounterRfqId(null); }}
                          className="py-2.5 px-4 rounded-xl font-semibold text-sm border border-[#1f1f1f] text-gray-500 hover:bg-white/5 active:scale-95 transition-all duration-200"
                        >
                          Cancel
                        </button>
                      </div>
                    </div>
                  ) : null}
                  
                  <div className="flex space-x-2">
                    <button
                      onClick={() => handleAcceptRFQ(rfq)}
                      className="flex-1 py-2.5 rounded-xl font-semibold text-sm bg-gradient-to-r from-green-500 to-green-600 hover:from-green-400 hover:to-green-500 active:scale-95 transition-all duration-200 text-white shadow-lg shadow-green-500/20"
                    >
                      Accept
                    </button>
                    <button
                      onClick={() => openRFQCounterForm(rfq)}
                      className="flex-1 py-2.5 rounded-xl font-semibold text-sm border border-green-500/30 text-green-400 hover:bg-green-500/10 hover:border-green-400 active:scale-95 transition-all duration-200"
                    >
                      Counter Offer
                    </button>
                    <button
                      onClick={() => handleRejectRFQ(rfq)}
                      className="flex-1 py-2.5 rounded-xl font-semibold text-sm border border-red-500/30 text-red-400 hover:bg-red-500/10 hover:border-red-400 active:scale-95 transition-all duration-200"
                    >
                      Reject
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
        
        {respondedRFQs.length > 0 && (
          <div>
            <h3 className="text-lg font-semibold text-white mb-4">Responded Requests</h3>
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
              {respondedRFQs.map((rfq) => (
                <div key={rfq.id} className="bg-[#161616] border border-[#1f1f1f] rounded-2xl p-4 opacity-75 shadow-lg shadow-green-500/5">
                  <div className="flex justify-between items-start mb-4">
                    <div>
                      <h4 className="font-semibold text-white">{rfq.products?.title || 'Unknown Product'}</h4>
                      <p className="text-sm text-gray-500">
                        From: {rfq.profiles?.company_name || rfq.profiles?.contact_email || 'Unknown Buyer'}
                      </p>
                    </div>
                    <span className={`px-3 py-1 text-xs rounded-full ${
                      rfq.status === 'accepted' ? 'bg-green-600 text-white' :
                      rfq.status === 'rejected' ? 'bg-red-600 text-white' :
                      rfq.status === 'countered' ? 'bg-green-600 text-white' :
                      'bg-gray-600 text-white'
                    }`}>
                      {rfq.status.charAt(0).toUpperCase() + rfq.status.slice(1)}
                    </span>
                  </div>
                  
                  <div className="space-y-2">
                    <div className="flex justify-between text-sm">
                      <span className="text-gray-500">Quantity:</span>
                      <span className="text-white">{rfq.quantity} units</span>
                    </div>
                    <div className="flex justify-between text-sm">
                      <span className="text-gray-500">
                        {rfq.status === 'accepted' ? 'Accepted Price:' : 
                        rfq.status === 'countered' ? 'Counter Price:' : 'Proposed Price:'}
                      </span>
                      <span className="text-white">
                        {(rfq.final_price || rfq.proposed_price).toFixed(2)} MAD/unit
                      </span>
                    </div>
                    <div className="flex justify-between text-sm">
                      <span className="text-yellow-400">Platform Commission:</span>
                      <span className="text-yellow-400 font-medium">{getCommissionPerUnit(rfq.quantity).toFixed(2)} MAD/unit</span>
                    </div>
                  </div>
                  
                  {rfq.factory_message && (
                    <div className="bg-white/5 rounded-xl p-3 mt-4">
                      <p className="text-xs text-gray-600 mb-1">Your Message:</p>
                      <p className="text-sm text-gray-400">{rfq.factory_message}</p>
                    </div>
                  )}
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    );
  };

  const renderOrders = () => (
    <div className="p-8">
      <h2 className="text-xl font-bold text-white mb-6">Orders</h2>
      
      {orders.length === 0 ? (
        <div className="bg-[#161616] border border-[#1f1f1f] rounded-2xl p-8 text-center shadow-lg shadow-green-500/5">
          <svg className="mx-auto h-12 w-12 text-gray-500 mb-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M16 11V7a4 4 0 00-8 0v4M5 9h14l1 12H4L5 9z" />
          </svg>
          <p className="text-gray-500">No orders yet</p>
        </div>
      ) : (
        <div className="bg-[#161616] border border-[#1f1f1f] rounded-2xl overflow-hidden shadow-lg shadow-green-500/5">
          <table className="w-full">
            <thead className="bg-white/5">
              <tr>
                <th className="px-6 py-3 text-left text-gray-500 text-xs uppercase tracking-wider">Order ID</th>
                <th className="px-6 py-3 text-left text-gray-500 text-xs uppercase tracking-wider">Product</th>
                <th className="px-6 py-3 text-left text-gray-500 text-xs uppercase tracking-wider">Quantity</th>
                <th className="px-6 py-3 text-left text-gray-500 text-xs uppercase tracking-wider">Total</th>
                <th className="px-6 py-3 text-left text-gray-500 text-xs uppercase tracking-wider">Paiement</th>
                <th className="px-6 py-3 text-left text-gray-500 text-xs uppercase tracking-wider">Status</th>
                <th className="px-6 py-3 text-left text-gray-500 text-xs uppercase tracking-wider">Actions</th>
                <th className="px-6 py-3 text-left text-gray-500 text-xs uppercase tracking-wider">Date</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#1f1f1f]">
              {orders.map((order) => {
                const product = order.product || products.find(p => p.id === order.product_id);
                const nextStatus = ORDER_STATUS_FLOW[order.status];
                return (
                  <tr key={order.id} className="hover:bg-white/5">
                    <td className="px-6 py-4 text-gray-400 text-sm">#{order.id.slice(0, 8)}</td>
                    <td className="px-6 py-4 text-gray-400 text-sm">{product?.title || 'Unknown'}</td>
                    <td className="px-6 py-4 text-gray-400 text-sm">{order.quantity}</td>
                    <td className="px-6 py-4 text-gray-400 text-sm">{order.total_amount.toFixed(2)} MAD</td>
                    <td className="px-6 py-4 text-sm">
                      {paymentsByOrder[order.id] ? (
                        <div style={{ display:'flex', flexDirection:'column', gap:'2px' }}>
                          <span style={{ color:'#10b981', fontSize:'12px', fontWeight:700 }}>
                            ✅ Dépôt: {paymentsByOrder[order.id].deposit_50?.toFixed(2)} MAD
                          </span>
                          <span style={{ color:'#f59e0b', fontSize:'11px' }}>
                            ⏳ Restant: {paymentsByOrder[order.id].remaining_50?.toFixed(2)} MAD
                          </span>
                        </div>
                      ) : (
                        <span style={{ color:'#64748b', fontSize:'12px' }}>—</span>
                      )}
                    </td>
                    <td className="px-6 py-4 text-sm">
                      <span className={`px-2 py-1 rounded text-xs ${
                        order.status === 'pending' ? 'bg-yellow-600' :
                        order.status === 'processing' ? 'bg-blue-600' :
                        order.status === 'shipped' ? 'bg-purple-600' :
                        order.status === 'delivered' ? 'bg-green-600' :
                        'bg-gray-600'
                      } text-white`}>
                        {order.status}
                      </span>
                    </td>
                    <td className="px-6 py-4 text-sm">
                      {nextStatus ? (
                        <button
                          onClick={() => updateOrderStatus(order.id, order.status)}
                          className="px-3 py-1 bg-gradient-to-r from-green-500 to-green-600 hover:from-green-400 hover:to-green-500 text-white text-xs rounded-xl transition-all duration-200"
                        >
                          Mark {nextStatus}
                        </button>
                      ) : (
                        <span className="text-gray-600 text-xs">Completed</span>
                      )}
                    </td>
                    <td className="px-6 py-4 text-gray-400 text-sm">
                      {new Date(order.created_at).toLocaleDateString()}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );

  if (loading) {
    return (
      <div className="min-h-screen bg-[#0d0d0d] flex items-center justify-center">
        <div className="text-gray-500">Loading...</div>
      </div>
    );
  }

  if (suspended) {
    return (
      <div style={{ minHeight: '100vh', background: '#080b14', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
        <div style={{ background: '#0e1220', border: '1px solid #ef444444', borderRadius: '24px', padding: '48px', maxWidth: '440px', textAlign: 'center' }}>
          <span style={{ fontSize: '3rem' }}>🚫</span>
          <h2 style={{ color: '#ef4444', fontWeight: 900, fontSize: '1.5rem', margin: '16px 0 8px' }}>Compte Suspendu</h2>
          <p style={{ color: '#64748b', marginBottom: '16px' }}>Votre compte a été suspendu par l'administration.</p>
          <div style={{ background: '#ef444411', border: '1px solid #ef444433', borderRadius: '12px', padding: '12px 16px', marginBottom: '24px' }}>
            <p style={{ color: '#fca5a5', fontSize: '14px' }}>Raison: <strong>{suspensionReason}</strong></p>
          </div>
          <p style={{ color: '#475569', fontSize: '13px' }}>Contactez l'administration pour régulariser votre situation.</p>
          <a href="mailto:snopyadmino@gmail.com"
            style={{ display: 'block', marginTop: '20px', background: 'linear-gradient(135deg, #7c3aed, #ec4899)', color: 'white', padding: '12px', borderRadius: '12px', fontWeight: 700, textDecoration: 'none' }}>
            Contacter l'Admin
          </a>
        </div>
      </div>
    );
  }

  return (
    <div className="flex min-h-screen bg-[#0d0d0d] text-white">
      <style>{`
        @keyframes countUp {
          from { opacity: 0; transform: translateY(10px); }
          to { opacity: 1; transform: translateY(0); }
        }
        @keyframes fadeSlideIn {
          from { opacity: 0; transform: translateX(-20px); }
          to { opacity: 1; transform: translateX(0); }
        }
      `}</style>

      {/* SIDEBAR */}
      <aside className="w-60 fixed left-0 top-0 h-full bg-[#111111] border-r border-[#1f1f1f] z-50 flex flex-col">
        {/* Logo */}
        <div className="px-6 py-5 border-b border-[#1f1f1f]">
          <div className="flex items-center gap-2">
            <span className="text-lg font-bold bg-gradient-to-r from-green-400 to-green-500 bg-clip-text text-transparent">B2B Morocco</span>
            <span className="w-2 h-2 rounded-full bg-green-400 animate-pulse" />
          </div>
        </div>

        {/* Factory Avatar */}
        <div className="p-4 border-b border-[#1f1f1f] mb-4">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-green-500/20 border border-green-500/30 flex items-center justify-center">
              <span className="text-green-400 font-bold text-sm">
                {profile?.company_name?.[0]?.toUpperCase() ?? 'F'}
              </span>
            </div>
            <div>
              <p className="text-white text-sm font-semibold truncate max-w-[130px]">
                {profile?.company_name ?? 'Factory'}
              </p>
              <p className="text-green-400 text-xs">● En ligne</p>
            </div>
          </div>
        </div>

        {/* Nav sections */}
        <div className="flex-1 overflow-y-auto px-3 py-2">
          <p className="text-[10px] font-bold text-gray-600 uppercase tracking-widest px-3 mb-2">DASHBOARDS</p>
          {navItems.slice(0, 3).map(item => (
            <button
              key={item.id}
              onClick={() => setActiveSection(item.id)}
              className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm transition-all duration-200 ${
                activeSection === item.id
                  ? 'bg-green-500/10 text-green-400 border-l-2 border-green-400'
                  : 'text-gray-500 hover:text-gray-300 hover:bg-white/5 border-l-2 border-transparent'
              }`}
            >
              {item.icon}
              <span className="flex-1 text-left">{item.label}</span>
            </button>
          ))}
          <p className="text-[10px] font-bold text-gray-600 uppercase tracking-widest px-3 mb-2 mt-4">GESTION</p>
          {navItems.slice(3).map(item => (
            <button
              key={item.id}
              onClick={() => setActiveSection(item.id)}
              className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm transition-all duration-200 ${
                activeSection === item.id
                  ? 'bg-green-500/10 text-green-400 border-l-2 border-green-400'
                  : 'text-gray-500 hover:text-gray-300 hover:bg-white/5 border-l-2 border-transparent'
              }`}
            >
              {item.icon}
              <span className="flex-1 text-left">{item.label}</span>
              {item.id === 'messages' && messages.some(m => m.message_type === 'offer' && m.offer_data?.status === 'pending') ? (
                <span className="relative flex h-3 w-3">
                  <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-red-400 opacity-75"></span>
                  <span className="relative inline-flex rounded-full h-3 w-3 bg-red-500"></span>
                </span>
              ) : item.id === 'messages' && messages.length > 0 ? (
                <span className="bg-white/10 text-gray-500 text-xs px-2 py-1 rounded-full">
                  {messages.length}
                </span>
              ) : item.id === 'rfq' ? (
                <>
                  {rfqRequests.filter(r => r.status === 'pending').length > 0 && (
                    <span className="bg-green-500 text-black text-xs font-bold px-1.5 py-0.5 rounded-full">
                      {rfqRequests.filter(r => r.status === 'pending').length}
                    </span>
                  )}
                </>
              ) : null}
            </button>
          ))}
        </div>

        {/* Bottom */}
        <div className="px-3 py-4 border-t border-[#1f1f1f]">
          <button
            onClick={toggleTheme}
            className="w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm text-gray-500 hover:text-gray-300 hover:bg-white/5 transition-all mb-1"
          >
            {theme === 'dark' ? (
              <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M20.354 15.354A9 9 0 018.646 3.646 9.003 9.003 0 0012 21a9.003 9.003 0 008.354-5.646z" />
              </svg>
            ) : (
              <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 3v1m0 16v1m9-9h-1M4 12H3m15.364 6.364l-.707-.707M6.343 6.343l-.707-.707m12.728 0l-.707.707M6.343 17.657l-.707.707M16 12a4 4 0 11-8 0 4 4 0 018 0z" />
              </svg>
            )}
            <span>Toggle Theme</span>
          </button>
          <button
            onClick={handleSignOut}
            className="w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm text-gray-500 hover:text-gray-300 hover:bg-white/5 transition-all"
          >
            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17 16l4-4m0 0l-4-4m4 4H7m6 4v1a3 3 0 01-3 3H6a3 3 0 01-3-3V7a3 3 0 013-3h4a3 3 0 013 3v1" />
            </svg>
            Sign Out
          </button>
        </div>
      </aside>

      {/* MAIN CONTENT */}
      <main className="flex-1 ml-60">
        {/* Top bar */}
        <header className="sticky top-0 z-40 bg-[#0d0d0d]/80 backdrop-blur-xl border-b border-[#1f1f1f] px-8 h-16 flex items-center justify-between">
          <h1 className="text-lg font-semibold text-white">{sectionTitles[activeSection]}</h1>
          <div className="flex items-center gap-3">
            <button className="relative p-2 text-gray-500 hover:text-gray-300 transition-colors">
              <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 17h5l-1.405-1.405A2.032 2.032 0 0118 14.158V11a6.002 6.002 0 00-4-5.659V5a2 2 0 10-4 0v.341C7.67 6.165 6 8.388 6 11v3.159c0 .538-.214 1.055-.595 1.436L4 17h5m6 0v1a3 3 0 11-6 0v-1m6 0H9" />
              </svg>
              <span className="absolute top-1 right-1 w-2 h-2 bg-green-400 rounded-full"></span>
            </button>
            <button onClick={toggleTheme} className="p-2 text-gray-500 hover:text-gray-300 transition-colors">
              {theme === 'dark' ? (
                <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M20.354 15.354A9 9 0 018.646 3.646 9.003 9.003 0 0012 21a9.003 9.003 0 008.354-5.646z" />
                </svg>
              ) : (
                <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 3v1m0 16v1m9-9h-1M4 12H3m15.364 6.364l-.707-.707M6.343 6.343l-.707-.707m12.728 0l-.707.707M6.343 17.657l-.707.707M16 12a4 4 0 11-8 0 4 4 0 018 0z" />
                </svg>
              )}
            </button>
            <div className="w-8 h-8 rounded-full bg-gradient-to-br from-green-400 to-green-600 flex items-center justify-center text-white text-xs font-bold">
              {user?.user_metadata?.name?.[0] || user?.email?.[0] || 'F'}
            </div>
          </div>
        </header>

        <div className="animate-in fade-in slide-in-from-bottom-4 duration-500">
          {activeSection === 'home' && renderHome()}
          {activeSection === 'products' && renderProducts()}
          {activeSection === 'marketplace' && renderMarketplace()}
          {activeSection === 'orders' && renderOrders()}
          {activeSection === 'messages' && renderMessages()}
          {activeSection === 'rfq' && renderRFQ()}
        </div>
      </main>

      {/* EDIT PRODUCT MODAL */}
      {showEditModal && editingProduct && (
        <div className="fixed inset-0 bg-black/80 backdrop-blur-sm flex items-center justify-center z-50">
          <div className="bg-[#161616] rounded-2xl p-6 w-full max-w-md max-h-[90vh] overflow-y-auto border border-[#1f1f1f]">
            <h3 className="text-xl font-bold text-white mb-4">Edit Product</h3>
            
            <div className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-gray-500 mb-2">Base Price (MAD)</label>
                <input
                  type="number"
                  value={editForm.base_price_mad}
                  onChange={(e) => setEditForm({...editForm, base_price_mad: e.target.value})}
                  className="w-full px-4 py-2 bg-white/5 border border-[#1f1f1f] rounded-xl text-white focus:outline-none focus:border-green-500 placeholder-gray-600"
                />
              </div>
              
              <div>
                <label className="block text-sm font-medium text-gray-500 mb-2">Marketplace Price (MAD)</label>
                <input
                  type="number"
                  value={editForm.marketplace_price_mad}
                  onChange={(e) => setEditForm({...editForm, marketplace_price_mad: e.target.value})}
                  className="w-full px-4 py-2 bg-white/5 border border-[#1f1f1f] rounded-xl text-white focus:outline-none focus:border-green-500 placeholder-gray-600"
                />
              </div>
              
              <div>
                <label className="block text-sm font-medium text-gray-500 mb-2">MOQ</label>
                <input
                  type="number"
                  value={editForm.moq}
                  onChange={(e) => setEditForm({...editForm, moq: e.target.value})}
                  className="w-full px-4 py-2 bg-white/5 border border-[#1f1f1f] rounded-xl text-white focus:outline-none focus:border-green-500 placeholder-gray-600"
                />
              </div>
              
              <div>
                <label className="block text-sm font-medium text-gray-500 mb-2">Stock</label>
                <input
                  type="number"
                  value={editForm.stock}
                  onChange={(e) => setEditForm({...editForm, stock: e.target.value})}
                  className="w-full px-4 py-2 bg-white/5 border border-[#1f1f1f] rounded-xl text-white focus:outline-none focus:border-green-500 placeholder-gray-600"
                />
              </div>
              
              <div className="flex items-center justify-between pt-2">
                <label className="text-sm font-medium text-gray-500">Mettre en promotion?</label>
                <button
                  type="button"
                  onClick={() => setEditForm({...editForm, is_on_sale: !editForm.is_on_sale, sale_price_mad: editForm.is_on_sale ? '' : editForm.sale_price_mad})}
                  className={`relative w-11 h-6 rounded-full transition-colors ${editForm.is_on_sale ? 'bg-green-500' : 'bg-white/10'}`}
                >
                  <span className={`absolute top-0.5 left-0.5 w-5 h-5 bg-white rounded-full transition-transform ${editForm.is_on_sale ? 'translate-x-5' : ''}`} />
                </button>
              </div>
              
              {editForm.is_on_sale && (
                <div>
                  <label className="block text-sm font-medium text-gray-500 mb-2">Prix promotionnel (MAD)</label>
                  <input
                    type="number"
                    value={editForm.sale_price_mad}
                    onChange={(e) => setEditForm({...editForm, sale_price_mad: e.target.value})}
                    className="w-full px-4 py-2 bg-white/5 border border-green-500 rounded-xl text-white focus:outline-none focus:border-green-400 placeholder-gray-600"
                    placeholder="0.00"
                    step="0.01"
                    min="0"
                  />
                </div>
              )}
              
              <div className="flex items-center justify-between">
                <label className="text-sm font-medium text-gray-500">En rupture de stock?</label>
                <button
                  type="button"
                  onClick={() => setEditForm({...editForm, in_stock: !editForm.in_stock})}
                  className={`relative w-11 h-6 rounded-full transition-colors ${!editForm.in_stock ? 'bg-red-500' : 'bg-white/10'}`}
                >
                  <span className={`absolute top-0.5 left-0.5 w-5 h-5 bg-white rounded-full transition-transform ${!editForm.in_stock ? 'translate-x-5' : ''}`} />
                </button>
              </div>
            </div>
            
            <div className="flex gap-4 mt-6">
              <button
                onClick={handleSaveEdit}
                className="flex-1 py-2.5 rounded-xl font-semibold text-sm bg-gradient-to-r from-green-500 to-green-600 hover:from-green-400 hover:to-green-500 active:scale-95 transition-all duration-200 shadow-lg shadow-green-500/20 hover:shadow-green-500/40 text-white"
              >
                Save Changes
              </button>
              <button
                onClick={() => setShowEditModal(false)}
                className="flex-1 py-2.5 rounded-xl font-semibold text-sm border border-[#1f1f1f] text-gray-500 hover:bg-white/5 active:scale-95 transition-all duration-200"
              >
                Cancel
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ADD PRODUCT MODAL */}
      {showAddModal && (
        <div className="fixed inset-0 bg-black/80 backdrop-blur-sm flex items-center justify-center z-50">
          <div className="bg-[#161616] rounded-2xl p-6 w-full max-w-md max-h-[90vh] overflow-y-auto border border-[#1f1f1f]">
            <h3 className="text-xl font-bold text-white mb-4">Add New Product</h3>
            
            <div className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-gray-500 mb-2">Product Images (up to 5)</label>
                <div className="space-y-4">
                  <div className="border-2 border-dashed border-[#1f1f1f] rounded-xl p-4">
                    <input
                      type="file"
                      id="product-images"
                      multiple
                      accept="image/*"
                      onChange={handleImageUpload}
                      className="hidden"
                    />
                    <label
                      htmlFor="product-images"
                      className="cursor-pointer flex flex-col items-center justify-center text-center"
                    >
                      <svg className="w-8 h-8 mx-auto mb-2 text-gray-500" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M7 16a4 4 0 01-.88-7.903A5 5 0 1115.9 6L16 6a5 5 0 011 9.9M15 13l-3-3m0 0l-3 3m3-3v12" />
                      </svg>
                      <p className="text-sm text-gray-500">Click to upload images</p>
                      <p className="text-xs text-gray-600">PNG, JPG, GIF up to 5MB each</p>
                    </label>
                  </div>
                  
                  {imagePreviews.length > 0 && (
                    <div className="grid grid-cols-3 gap-2">
                      {imagePreviews.map((preview, index) => (
                        <div key={index} className="relative group">
                          <img
                            src={preview}
                            alt={`Product image ${index + 1}`}
                            className="w-full h-24 object-cover rounded-xl border border-[#1f1f1f]"
                          />
                          <button
                            type="button"
                            onClick={() => removeImage(index)}
                            className="absolute top-1 right-1 bg-red-600 hover:bg-red-700 text-white rounded-full p-1 opacity-0 group-hover:opacity-100 transition-opacity"
                          >
                            <svg className="w-3 h-3" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                            </svg>
                          </button>
                        </div>
                      ))}
                    </div>
                  )}
                  
                  {isUploading && (
                    <div className="mt-3">
                      <div className="flex justify-between text-sm text-gray-500 mb-1">
                        <span>Uploading images...</span>
                        <span>{Math.round(uploadProgress)}%</span>
                      </div>
                      <div className="w-full bg-white/10 rounded-full h-2">
                        <div
                          className="bg-green-500 h-2 rounded-full transition-all duration-300"
                          style={{ width: `${uploadProgress}%` }}
                        />
                      </div>
                    </div>
                  )}
                </div>
              </div>
              
              <div className="border-b border-[#1f1f1f] pb-4">
                <h4 className="text-sm font-semibold text-green-400 mb-3 uppercase tracking-wide">Basic Information</h4>
                
                <div className="space-y-4">
                  <div>
                    <label className="block text-sm font-medium text-gray-500 mb-2">Product Name *</label>
                    <input
                      type="text"
                      value={addForm.title}
                      onChange={(e) => setAddForm({...addForm, title: e.target.value})}
                      className="w-full px-4 py-2 bg-white/5 border border-[#1f1f1f] rounded-xl text-white focus:outline-none focus:border-green-500 placeholder-gray-600"
                      placeholder="Enter product name"
                    />
                  </div>
                  
                  <div>
                    <label className="block text-sm font-medium text-gray-500 mb-2">Description</label>
                    <textarea
                      value={addForm.description}
                      onChange={(e) => setAddForm({...addForm, description: e.target.value})}
                      className="w-full px-4 py-2 bg-white/5 border border-[#1f1f1f] rounded-xl text-white focus:outline-none focus:border-green-500 placeholder-gray-600 resize-none"
                      placeholder="Detailed product description, specifications, features..."
                      rows={3}
                    />
                  </div>
                  
                  <div>
                    <label className="block text-sm font-medium text-gray-500 mb-2">Category *</label>
                    <select
                      value={addForm.category}
                      onChange={(e) => setAddForm({...addForm, category: e.target.value})}
                      className="w-full px-4 py-2 bg-white/5 border border-[#1f1f1f] rounded-xl text-white focus:outline-none focus:border-green-500"
                    >
                      <option value="">Select a category</option>
                      <option value="Textile">Textile</option>
                      <option value="Leather">Leather</option>
                      <option value="Food">Food</option>
                      <option value="Ceramics">Ceramics</option>
                      <option value="Electronics">Electronics</option>
                      <option value="Agriculture">Agriculture</option>
                      <option value="Chemical">Chemical</option>
                      <option value="Other">Other</option>
                    </select>
                  </div>
                </div>
              </div>
              
              <div className="border-b border-[#1f1f1f] pb-4">
                <h4 className="text-sm font-semibold text-green-400 mb-3 uppercase tracking-wide">Pricing & Quantity</h4>
                
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="block text-sm font-medium text-gray-500 mb-2">Base Price (MAD) *</label>
                    <input
                      type="number"
                      value={addForm.base_price_mad}
                      onChange={(e) => setAddForm({...addForm, base_price_mad: e.target.value})}
                      className="w-full px-4 py-2 bg-white/5 border border-[#1f1f1f] rounded-xl text-white focus:outline-none focus:border-green-500 placeholder-gray-600"
                      placeholder="0.00"
                      step="0.01"
                      min="0"
                    />
                  </div>
                  
                  <div>
                    <label className="block text-sm font-medium text-gray-500 mb-2">Unit *</label>
                    <select
                      value={addForm.unit}
                      onChange={(e) => setAddForm({...addForm, unit: e.target.value})}
                      className="w-full px-4 py-2 bg-white/5 border border-[#1f1f1f] rounded-xl text-white focus:outline-none focus:border-green-500"
                    >
                      <option value="Piece">Piece</option>
                      <option value="Kg">Kg</option>
                      <option value="Liter">Liter</option>
                      <option value="Meter">Meter</option>
                      <option value="Box">Box</option>
                      <option value="Ton">Ton</option>
                    </select>
                  </div>
                </div>
                
                <div className="grid grid-cols-2 gap-4 mt-4">
                  <div>
                    <label className="block text-sm font-medium text-gray-500 mb-2">MOQ (Min Order) *</label>
                    <input
                      type="number"
                      value={addForm.moq}
                      onChange={(e) => setAddForm({...addForm, moq: e.target.value})}
                      className="w-full px-4 py-2 bg-white/5 border border-[#1f1f1f] rounded-xl text-white focus:outline-none focus:border-green-500 placeholder-gray-600"
                      placeholder="1"
                      min="1"
                    />
                  </div>
                  
                  <div>
                    <label className="block text-sm font-medium text-gray-500 mb-2">Stock Quantity *</label>
                    <input
                      type="number"
                      value={addForm.stock}
                      onChange={(e) => setAddForm({...addForm, stock: e.target.value})}
                      className="w-full px-4 py-2 bg-white/5 border border-[#1f1f1f] rounded-xl text-white focus:outline-none focus:border-green-500 placeholder-gray-600"
                      placeholder="0"
                      min="0"
                    />
                  </div>
                </div>
                
                <div className="bg-white/5 p-3 rounded-xl mt-4">
                  <p className="text-sm text-gray-500">
                    <span className="font-medium">Marketplace Price:</span> 
                    <span className="text-green-400 ml-2 text-lg font-bold">
                      {addForm.base_price_mad ? (parseFloat(addForm.base_price_mad) * 1.05).toFixed(2) : '0.00'} MAD
                    </span>
                    <span className="text-xs text-gray-600 ml-2">per {addForm.unit.toLowerCase()} (Base x 1.05)</span>
                  </p>
                </div>
              </div>

              <div className="flex items-center justify-between pt-2">
                <label className="text-sm font-medium text-gray-500">Mettre en promotion?</label>
                <button
                  type="button"
                  onClick={() => setAddForm({...addForm, is_on_sale: !addForm.is_on_sale, sale_price_mad: addForm.is_on_sale ? '' : addForm.sale_price_mad})}
                  className={`relative w-11 h-6 rounded-full transition-colors ${addForm.is_on_sale ? 'bg-green-500' : 'bg-white/10'}`}
                >
                  <span className={`absolute top-0.5 left-0.5 w-5 h-5 bg-white rounded-full transition-transform ${addForm.is_on_sale ? 'translate-x-5' : ''}`} />
                </button>
              </div>
              
              {addForm.is_on_sale && (
                <div>
                  <label className="block text-sm font-medium text-gray-500 mb-2">Prix promotionnel (MAD)</label>
                  <input
                    type="number"
                    value={addForm.sale_price_mad}
                    onChange={(e) => setAddForm({...addForm, sale_price_mad: e.target.value})}
                    className="w-full px-4 py-2 bg-white/5 border border-green-500 rounded-xl text-white focus:outline-none focus:border-green-400 placeholder-gray-600"
                    placeholder="0.00"
                    step="0.01"
                    min="0"
                  />
                </div>
              )}
              
              <div className="flex items-center justify-between">
                <label className="text-sm font-medium text-gray-500">En rupture de stock?</label>
                <button
                  type="button"
                  onClick={() => setAddForm({...addForm, in_stock: !addForm.in_stock})}
                  className={`relative w-11 h-6 rounded-full transition-colors ${!addForm.in_stock ? 'bg-red-500' : 'bg-white/10'}`}
                >
                  <span className={`absolute top-0.5 left-0.5 w-5 h-5 bg-white rounded-full transition-transform ${!addForm.in_stock ? 'translate-x-5' : ''}`} />
                </button>
              </div>
            </div>
            
            <div className="border-b border-[#1f1f1f] pb-4 mt-4">
              <h4 className="text-sm font-semibold text-green-400 mb-3 uppercase tracking-wide">Product Video</h4>
              
              {!videoPreview ? (
                <div className="border-2 border-dashed border-[#1f1f1f] rounded-xl p-6 text-center hover:border-green-500/30 transition-colors">
                  <input
                    type="file"
                    accept=".mp4,.mov,video/mp4,video/quicktime"
                    onChange={handleVideoUpload}
                    className="hidden"
                    id="video-upload"
                  />
                  <label
                    htmlFor="video-upload"
                    className="cursor-pointer flex flex-col items-center justify-center text-center"
                  >
                    <svg className="w-10 h-10 mx-auto mb-2 text-gray-500" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 10l4.553-2.276A1 1 0 0121 8.618v6.764a1 1 0 01-1.447.894L15 14M5 18h8a2 2 0 002-2V8a2 2 0 00-2-2H5a2 2 0 00-2 2v8a2 2 0 002 2z" />
                    </svg>
                    <p className="text-sm text-gray-500">Click to upload video</p>
                    <p className="text-xs text-gray-600 mt-1">.mp4 or .mov up to 10MB</p>
                  </label>
                </div>
              ) : (
                <div className="relative">
                  <video
                    src={videoPreview}
                    controls
                    className="w-full rounded-xl max-h-48 object-cover"
                  />
                  <button
                    type="button"
                    onClick={removeVideo}
                    className="absolute top-2 right-2 bg-red-600 hover:bg-red-700 text-white rounded-full p-2 transition-colors"
                  >
                    <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                    </svg>
                  </button>
                  <p className="text-xs text-gray-600 mt-2 text-center">
                    {productVideo?.name} ({(productVideo!.size / (1024 * 1024)).toFixed(2)} MB)
                  </p>
                </div>
              )}
              
              {isVideoUploading && (
                <div className="mt-3">
                  <div className="flex justify-between text-sm text-gray-500 mb-1">
                    <span>{videoUploadProgress === 100 ? 'Upload Complete' : `Uploading ${Math.round(videoUploadProgress)}%...`}</span>
                    <span>{Math.round(videoUploadProgress)}%</span>
                  </div>
                  <div className="w-full bg-white/10 rounded-full h-2">
                    <div
                      className={`h-2 rounded-full transition-all duration-300 ${videoUploadProgress === 100 ? 'bg-green-500' : 'bg-green-500'}`}
                      style={{ width: `${videoUploadProgress}%` }}
                    />
                  </div>
                  {videoUploadProgress === 100 && (
                    <p className="text-xs text-green-400 mt-2">Video uploaded successfully! You can now submit the form.</p>
                  )}
                </div>
              )}
              
              <div className="flex items-center my-3">
                <div className="flex-1 border-t border-[#1f1f1f]"></div>
                <span className="px-3 text-xs text-gray-600">OR use external URL</span>
                <div className="flex-1 border-t border-[#1f1f1f]"></div>
              </div>
              
              <div>
                <input
                  type="url"
                  value={addForm.video_url}
                  onChange={(e) => setAddForm({...addForm, video_url: e.target.value})}
                  className="w-full px-4 py-2 bg-white/5 border border-[#1f1f1f] rounded-xl text-white focus:outline-none focus:border-green-500 text-sm placeholder-gray-600"
                  placeholder="https://youtube.com/watch?v=... or https://vimeo.com/..."
                  disabled={!!videoPreview}
                />
              </div>
            </div>
            
            <div className="flex gap-4 mt-6">
              <button
                onClick={handleAddProduct}
                disabled={isUploading || isVideoUploading}
                className={`flex-1 py-2.5 rounded-xl font-semibold text-sm bg-gradient-to-r from-green-500 to-green-600 hover:from-green-400 hover:to-green-500 active:scale-95 transition-all duration-200 shadow-lg shadow-green-500/20 hover:shadow-green-500/40 text-white flex items-center justify-center gap-2 ${(isUploading || isVideoUploading) ? 'opacity-50 cursor-not-allowed' : ''}`}
              >
                {isVideoUploading && videoUploadProgress < 100 ? (
                  <>
                    <svg className="animate-spin h-4 w-4" viewBox="0 0 24 24">
                      <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" fill="none" />
                      <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z" />
                    </svg>
                    <span>Uploading {Math.round(videoUploadProgress)}%...</span>
                  </>
                ) : isVideoUploading && videoUploadProgress === 100 ? (
                  <>
                    <svg className="h-4 w-4 text-green-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
                    </svg>
                    <span>Video Ready</span>
                  </>
                ) : isUploading ? (
                  <>
                    <svg className="animate-spin h-4 w-4" viewBox="0 0 24 24">
                      <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" fill="none" />
                      <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z" />
                    </svg>
                    <span>Uploading Images...</span>
                  </>
                ) : (
                  'Add Product'
                )}
              </button>
              <button
                onClick={() => {
                  setShowAddModal(false);
                  setAddForm({
                    title: '',
                    description: '',
                    category: '',
                    base_price_mad: '',
                    moq: '',
                    stock: '',
                    unit: 'Piece',
                    video_url: '',
                    is_on_sale: false,
                    sale_price_mad: '',
                    in_stock: true
                  });
                  setProductImages([]);
                  setImagePreviews([]);
                  if (videoPreview) URL.revokeObjectURL(videoPreview);
                  setProductVideo(null);
                  setVideoPreview(null);
                  setVideoUploadProgress(0);
                  setIsVideoUploading(false);
                }}
                className="flex-1 py-2.5 rounded-xl font-semibold text-sm border border-[#1f1f1f] text-gray-500 hover:bg-white/5 active:scale-95 transition-all duration-200"
              >
                Cancel
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}