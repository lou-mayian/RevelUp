// Revel settings.
// supabaseUrl and supabaseKey come from Supabase: Project Settings > API Keys.
// Use the PUBLISHABLE key (it starts with "sb_publishable_"). It is meant to be public, so it is safe in a web page.
// NEVER put the SECRET key (starts with "sb_secret_") or the old "service_role" key in this file.
// Leave both empty and the app runs in demo mode with sample data on one phone only.
window.REVEL_CONFIG = {
  supabaseUrl: "",            // e.g. "https://abcdefghijklm.supabase.co"
  supabaseAnonKey: "",        // paste the publishable key here, e.g. "sb_publishable_..."
  orgName: "Scape",           // shown next to the logo
  city: "Sydney",
  adminEmail: "lou.bath.12@gmail.com"  // shown on the privacy page as the contact
};
