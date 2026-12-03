// Database settings (Supabase). Fill the two values below, then commit.
// Where: Supabase > Project Settings > API: "Project URL" and the "anon public" key.
// The anon key is MEANT to be public (data is protected by login + row level security). NEVER put the service_role / secret key here.
// Leave both empty to run in LOCAL mode (data stays on this phone only).
window.ERP_CONFIG = {
  SUPABASE_URL: 'https://zgxidkqkaaevuawchooc.supabase.co',
  SUPABASE_ANON_KEY: 'sb_publishable_uZLe9h2zigoSVvSAFZgNgg_RkH7RDgr',
  EQUIPMENT_TABLE: true,
  // وضع الاختبار: true = البرنامج يفتح من غير شاشة دخول والبيانات على الموبايل بس (مش على السيرفر).
  // رجّعها false عشان شاشة الدخول ترجع والبيانات تتوصل بالسيرفر تاني.
  TEST_MODE: false,
  // دخول بزر واحد: البرنامج بيدخل على الحساب ده من غير ما يكتب اسم أو كلمة سر.
  // سيبه فاضي ('') لو عايز شاشة الدخول العادية (اسم + كلمة سر) ترجع.
  DEVICE_USER: 'kanywork1@gmail.com',
  DEVICE_PASS: '123456'
};
