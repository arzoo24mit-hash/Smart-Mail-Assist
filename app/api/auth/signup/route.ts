import { createClient } from '@supabase/supabase-js';
import { NextRequest, NextResponse } from 'next/server'; // Ensure NextResponse is imported

// Use service role key for testing to bypass email rate limits
const supabaseAdmin = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.SUPABASE_SERVICE_ROLE_KEY!
);

export async function POST(req: NextRequest): Promise<NextResponse> {
  const ip = req.headers.get('x-forwarded-for') || 'anonymous';

  // Temporarily disable rate limiter for debugging
  // const rateLimiter = new RateLimiterMemory({
  //   points: 50, // Increased from 5 to 50
  //   duration: 300, // 5 minutes
  // });

  // try {
  //   await rateLimiter.consume(ip); 
  // } catch {
  //   return NextResponse.json({ error: 'Too many signup attempts. Please try again later.' }, { status: 429 });
  // }

  try {
    const body = await req.json();
    const { email, password, name } = body as {
      email: string;
      password: string;
      name: string;
    };

    if (!email || !password || !name) {
      return NextResponse.json({ error: 'Missing required fields' }, { status: 400 });
    }

    const { data, error } = await supabaseAdmin.auth.signUp({
      email,
      password,
      options: {
        data: {
          name,
        },
        emailRedirectTo: null, // Skip email confirmation
      },
    });

    if (error) {
      console.error('Error during signup:', error);
      return NextResponse.json({ error: error.message }, { status: 400 });
    }

    // Insert into profiles table if user is returned (immediate, no email verification required)
    if (data && data.user) {
      const { id, email: userEmail } = data.user;
      const { error: profileError } = await supabaseAdmin.from('profiles').insert({
        id,
        username: name,
        email: userEmail,
        credits: 300,
      });
      if (profileError) {
        console.error('Error inserting profile:', profileError);
        return NextResponse.json({ error: profileError.message }, { status: 400 });
      }

      console.log('Profile created successfully for user:', id);
    }

    // Redirect to dashboard after successful signup
    const baseUrl = process.env.NEXTAUTH_URL || 'http://localhost:3000';
    const redirectUrl = `${baseUrl}/dashboard`;
    console.log('Redirecting to:', redirectUrl);
    return NextResponse.redirect(redirectUrl);
  } catch (error) {
    console.error('Unexpected error occurred:', error);
    return NextResponse.json({ error: 'Unexpected error occurred', details: error.message || error }, { status: 500 });
  }
}
