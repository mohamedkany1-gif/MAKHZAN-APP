// Database settings (Supabase). Fill the two values below, then commit.
// Where: Supabase > Project Settings > API: "Project URL" and the "anon public" key.
// The anon key is MEANT to be public (data is protected by login + row level security). NEVER put the service_role / secret key here.
// Leave both empty to run in LOCAL mode (data stays on this phone only).
window.ERP_CONFIG = {
  SUPABASE_URL: '',
  SUPABASE_ANON_KEY: '',
  EQUIPMENT_TABLE: true
};
