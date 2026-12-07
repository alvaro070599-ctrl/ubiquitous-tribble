'use strict';
const { readConfig } = require('./_lib/env');
const { getPool } = require('./_lib/db');

module.exports = async (req, res) => {
  if (req.method !== 'GET') {
    res.setHeader('Allow', 'GET');
    return res.status(405).json({ error: 'Método não permitido.' });
  }
  const c = readConfig();
  try {
    let soldNumbers = [...new Set([...c.soldNumbers, 47])];
    let images = {};
    if (process.env.DATABASE_URL) {
      const pool = getPool();
      // Números ficam indisponíveis assim que o QR Pix é gerado; não há confirmação automática do pagamento.
      const result = await pool.query(`SELECT DISTINCT n.number
        FROM public.raffle_order_numbers n
        JOIN public.raffle_orders o ON o.id = n.order_id
        WHERE o.status IN ('paid', 'legacy_paid')
           OR o.status = 'pending'
        ORDER BY n.number`);
      soldNumbers = [...new Set([...soldNumbers, ...result.rows.map(r => Number(r.number))])].sort((a,b)=>a-b);
      try {
        const imageResult = await pool.query('SELECT images FROM public.raffle_site_images WHERE id = 1');
        if (imageResult.rows[0] && imageResult.rows[0].images) images = imageResult.rows[0].images;
      } catch (imageErr) {
        if (imageErr && imageErr.code !== '42P01') throw imageErr;
      }
    }
    res.setHeader('Cache-Control', 'no-store');
    return res.status(200).json({
      PRICE: c.price, TOTAL_NUMBERS: c.totalNumbers, DRAW_DATE: c.drawDate,
      INSTAGRAM: c.instagram, SOLD_NUMBERS: soldNumbers,
      PRIZE_IMAGES: { premio1: images.premio1 || null, premio2: images.premio2 || null, premio3: images.premio3 || null },
      LOGO_IMAGE: images.logo || null,
    });
  } catch (err) {
    console.error('Erro ao consultar números da rifa:', err && err.message);
    return res.status(503).json({ error: 'Não foi possível consultar os números agora.' });
  }
};
