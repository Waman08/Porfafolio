'use server';

import { redirect } from 'next/navigation';
import { createClient } from '@/lib/supabase/server';
import { createAdminClient } from '@/lib/supabase/admin';

export async function loginAction(formData: FormData) {
  const email = formData.get('email') as string;
  const password = formData.get('password') as string;

  if (!email || !password) {
    return { error: 'Email y contraseña son obligatorios.' };
  }

  const supabase = await createClient();
  const { error } = await supabase.auth.signInWithPassword({ email, password });

  if (error) {
    return { error: 'Credenciales inválidas. Verificá tu email y contraseña.' };
  }

  redirect('/dashboard');
}

export async function registerAction(formData: FormData) {
  const email = formData.get('email') as string;
  const password = formData.get('password') as string;

  if (!email || !password) {
    return { error: 'Email y contraseña son obligatorios.' };
  }

  if (password.length < 6) {
    return { error: 'La contraseña debe tener al menos 6 caracteres.' };
  }

  const supabase = await createClient();
  const { data, error } = await supabase.auth.signUp({ email, password });

  if (error) {
    if (error.message.includes('already registered')) {
      return { error: 'Este email ya está registrado. Intentá iniciar sesión.' };
    }
    return { error: `Error al registrar: ${error.message}` };
  }

  // Create user row in usuarios table (bypassing RLS with admin client)
  if (data.user) {
    const admin = createAdminClient() as any;
    await admin.from('usuarios').upsert([{
      id: data.user.id,
      email: data.user.email!,
    }] as any);
  }

  // If email confirmation is disabled, redirect directly
  if (data.session) {
    redirect('/dashboard');
  }

  return { success: 'Cuenta creada. Revisá tu email para confirmar el registro.' };
}

export async function signOutAction() {
  const supabase = await createClient();
  await supabase.auth.signOut();
  redirect('/login');
}
