module.exports = function handler(req, res) {
  const supabaseUrl = (process.env.SUPABASE_URL || '').trim();
  const supabaseKey = (
    process.env.SUPABASE_SERVICE_ROLE_KEY ||
    process.env.SUPABASE_ANON_KEY ||
    ''
  ).trim();

  res.status(200).json({
    ok: true,
    cloudEnabled: Boolean(supabaseUrl && supabaseKey),
    provider: supabaseUrl && supabaseKey ? 'supabase' : 'local'
  });
};
