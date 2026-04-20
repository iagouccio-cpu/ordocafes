import { supabase } from "@/integrations/supabase/client";

export interface ShippingProfile {
  full_name: string | null;
  cpf: string | null;
  phone: string | null;
  zip_code: string | null;
  street: string | null;
  number: string | null;
  complement: string | null;
  neighborhood: string | null;
  city: string | null;
  state: string | null;
}

export const REQUIRED_PROFILE_FIELDS: (keyof ShippingProfile)[] = [
  "full_name",
  "cpf",
  "phone",
  "zip_code",
  "street",
  "number",
  "neighborhood",
  "city",
  "state",
];

export function isProfileComplete(p: Partial<ShippingProfile> | null | undefined): boolean {
  if (!p) return false;
  return REQUIRED_PROFILE_FIELDS.every((f) => {
    const v = p[f];
    return typeof v === "string" && v.trim().length > 0;
  });
}

export async function fetchProfile(userId: string): Promise<ShippingProfile | null> {
  const { data } = await supabase
    .from("profiles")
    .select("full_name, cpf, phone, zip_code, street, number, complement, neighborhood, city, state")
    .eq("user_id", userId)
    .maybeSingle();
  return (data as ShippingProfile) ?? null;
}