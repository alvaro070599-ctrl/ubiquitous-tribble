'use strict';
const { getPool } = require('./_lib/db');

function checkPassword(supplied) {
  const expected = String(process.env.ADMIN_PASSWORD || '');
  supplied = String(supplied || '');
  return !!expected && supplied.length === expected.length &&
    require('crypto').timingSafeEqual(Buffer.from(supplied), Buffer.from(expected));
}

module.exports = async (req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST');
    return res.status(405).json({ error: 'Método não permitido.' });
  }
  if (!checkPassword(req.body && req.body.password)) {
    return res.status(process.env.ADMIN_PASSWORD ? 401 : 503).json({ error: process.env.ADMIN_PASSWORD ? 'Senha incorreta.' : 'Painel não configurado.' });
  }

  const key = String((req.body && req.body.key) || '');
  const dataUrl = String((req.body && req.body.dataUrl) || '');
  if (!['premio1', 'premio2', 'premio3', 'logo'].includes(key)) {
    return res.status(400).json({ error: 'Campo de imagem inválido.' });
  }
  if (!/^data:image\/(png|jpeg|webp);base64,[A-Za-z0-9+/]+=*$/.test(dataUrl) || dataUrl.length > 900000) {
    return res.status(400).json({ error: 'Imagem inválida ou muito grande. Escolha JPG, PNG ou WEBP com até aproximadamente 650 KB.' });
  }

  try {
    const pool = getPool();
    await pool.query(`CREATE TABLE IF NOT EXISTS public.raffle_site_images (
      id integer PRIMARY KEY CHECK (id = 1),
      images jsonb NOT NULL DEFAULT '{}'::jsonb,
      updated_at timestamptz NOT NULL DEFAULT now()
    )`);
    await pool.query(`INSERT INTO public.raffle_site_images (id, images)
      VALUES (1, jsonb_build_object($1::text, $2::text))
      ON CONFLICT (id) DO UPDATE
      SET images = public.raffle_site_images.images || EXCLUDED.images,
          updated_at = now()`, [key, dataUrl]);
    return res.status(200).json({ success: true, key, message: 'Imagem salva. Ela já pode aparecer no site.' });
  } catch (err) {
    console.error('Erro ao salvar imagem da rifa:', err && err.message);
    return res.status(503).json({ error: 'Não foi possível salvar a imagem. Verifique a conexão do banco de dados.' });
  }
};
