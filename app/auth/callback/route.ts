import { createServerClient } from '@supabase/ssr';
import { cookies } from 'next/headers';
import { NextResponse } from 'next/server';

export async function GET(request: Request) {
  const requestUrl = new URL(request.url);
  const code = requestUrl.searchParams.get('code');

  if (code) {
    const cookieStore = await cookies();
    const supabase = createServerClient(
      process.env.NEXT_PUBLIC_SUPABASE_URL!,
      process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
      {
        cookies: {
          getAll() { return cookieStore.getAll(); },
          setAll(cookiesToSet) {
            cookiesToSet.forEach(({ name, value, options }) => {
              cookieStore.set(name, value, options);
            });
          },
        },
      }
    );

    const { data } = await supabase.auth.exchangeCodeForSession(code);

    if (data.user) {
      const { data: profile } = await supabase
        .from('profiles')
        .select('role')
        .eq('id', data.user.id)
        .single();

      if (!profile) {
        await supabase.from('profiles').insert({
          id: data.user.id,
          role: 'buyer',
          company_name: data.user.user_metadata?.full_name ?? 'New Company',
          contact_email: data.user.email,
          verified: false
        });
        return NextResponse.redirect(`${requestUrl.origin}/dashboard/buyer`);
      }

      if (profile.role === 'factory') return NextResponse.redirect(`${requestUrl.origin}/dashboard/factory`);
      return NextResponse.redirect(`${requestUrl.origin}/dashboard/buyer`);
    }
  }

  return NextResponse.redirect(`${requestUrl.origin}/login`);
}
