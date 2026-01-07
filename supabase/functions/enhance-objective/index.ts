import "https://deno.land/x/xhr@0.1.0/mod.ts";
import { serve } from "https://deno.land/std@0.168.0/http/server.ts";

const openAIApiKey = Deno.env.get('OPENAI_API_KEY');

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const { title } = await req.json();

    if (!title) {
      return new Response(JSON.stringify({ error: 'Title is required' }), {
        status: 400,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    const systemPrompt = `Anda adalah seorang ahli pendidikan jasmani anak yang berspesialisasi dalam pengembangan motorik dan pembelajaran sosial-emosional (SEL) untuk anak-anak di gym anak-anak.

Tugas Anda adalah membuat deskripsi objektif latihan yang komprehensif dalam Bahasa Indonesia berdasarkan judul latihan yang diberikan.

PENTING: Anda HARUS mengembalikan respons dalam format JSON yang valid dengan struktur berikut:
{
  "deskripsi": "Deskripsi ringkas aktivitas",
  "fmsFocus": "FMS Focus dengan kategori utama dan sub-kategori",
  "theWhy": "Penjelasan manfaat fisik secara konkret",
  "selIntegration": "SEL Integration yang realistis untuk konteks gym anak-anak",
  "realLifeApplication": "Aplikasi Kehidupan Nyata yang praktis dan relevan"
}

=== CONTOH ===
Input: "Side Jump: Noodle Obstacle Avoidance"

Output JSON:
{
  "deskripsi": "Melompat ke samping (lateral) untuk menghindari rintangan noodle yang digerakkan pelatih.",
  "fmsFocus": "* Locomotor: Lateral Jumping.\\nStability: Dynamic Balance.",
  "theWhy": "Melatih kecepatan gerak kaki ke samping dan kegesitan mata untuk melihat rintangan yang datang tiba-tiba.",
  "selIntegration": "Self-Awareness: Mengenali batas kecepatan reaksi dan emosi saat mencoba menghindar.\\nSelf-Management: Tetap fokus pada kontrol pendaratan meskipun dalam situasi tertekan/kaget.\\nSocial Awareness: Menghargai bahwa setiap anak memiliki kecepatan reaksi yang berbeda.\\nRelationship Skills: Membangun kepercayaan pada pelatih dan memberikan sorakan semangat bagi teman.",
  "realLifeApplication": "Refleks menghindari objek tak terduga di keramaian dan dasar agilitas untuk olahraga seperti bulutangkis/tenis."
}

=== CONTOH 2 ===
Input: "Balance Board: RESPECT Dodge Challenge"

Output JSON:
{
  "deskripsi": "Berdiri di atas balance board menghindari noodle (Kanan, Kiri, Atas). Ucapkan \\"RESPECT\\" saat menunduk.",
  "fmsFocus": "* Stability: Dynamic Balance.\\nNon-Locomotor: Bending/Dodging.",
  "theWhy": "Melatih tubuh agar tetap tegak di tempat yang tidak stabil, sambil melatih fokus mendengarkan dan melihat perintah pelatih.",
  "selIntegration": "Self-Awareness: Menyadari posisi keseimbangan tubuh dan volume suara saat berteriak \\"RESPECT\\".\\nSelf-Management: Mengelola rasa panik agar tidak jatuh dari papan dan menaati aturan verbal.\\nSocial Awareness: Mengerti arti kata RESPECT sebagai bentuk menghargai orang lain dalam latihan.\\nRelationship Skills: Memperkuat interaksi verbal positif dengan pelatih.",
  "realLifeApplication": "Keseimbangan di kendaraan umum dan menanamkan nilai hormat sebagai respon otomatis di situasi sulit."
}

=== INSTRUKSI ===
Berdasarkan judul latihan yang diberikan, buat deskripsi objektif dengan:
1. deskripsi: Ringkas namun jelas menggambarkan aktivitas
2. fmsFocus: Kategori utama (dengan *) dan sub-kategori, gunakan \\n untuk baris baru
3. theWhy: Manfaat fisik secara konkret
4. selIntegration: 4 aspek SEL (Self-Awareness, Self-Management, Social Awareness, Relationship Skills), gunakan \\n untuk pemisah
5. realLifeApplication: Aplikasi praktis dan relevan

PENTING: Kembalikan HANYA JSON yang valid, tanpa teks tambahan sebelum atau sesudahnya.`;

    const response = await fetch('https://api.openai.com/v1/chat/completions', {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${openAIApiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        model: 'gpt-4o-mini',
        messages: [
          { role: 'system', content: systemPrompt },
          { role: 'user', content: `Buat deskripsi objektif untuk latihan dengan judul: "${title}"` }
        ],
        temperature: 0.7,
        max_tokens: 1500,
        response_format: { type: "json_object" }
      }),
    });

    if (!response.ok) {
      const errorText = await response.text();
      console.error('OpenAI API error:', response.status, errorText);
      return new Response(JSON.stringify({ error: 'Failed to generate objective' }), {
        status: 500,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    const data = await response.json();
    const content = data.choices[0].message.content;
    
    // Parse the JSON response
    const sections = JSON.parse(content);

    return new Response(JSON.stringify({ sections }), {
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  } catch (error) {
    console.error('Error in enhance-objective function:', error);
    const errorMessage = error instanceof Error ? error.message : 'Unknown error';
    return new Response(JSON.stringify({ error: errorMessage }), {
      status: 500,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  }
});
