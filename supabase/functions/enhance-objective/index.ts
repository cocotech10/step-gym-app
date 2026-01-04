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
    const { exercise } = await req.json();

    if (!exercise) {
      return new Response(JSON.stringify({ error: 'Exercise text is required' }), {
        status: 400,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    const systemPrompt = `Anda adalah seorang ahli pendidikan jasmani anak yang berspesialisasi dalam pengembangan motorik dan pembelajaran sosial-emosional (SEL) untuk anak-anak di gym anak-anak.

Tugas Anda adalah mengubah deskripsi latihan sederhana menjadi format objektif yang komprehensif dalam Bahasa Indonesia.

PENTING: Ikuti format dan gaya penulisan PERSIS seperti contoh-contoh berikut:

=== CONTOH 1 ===
Input: "Melompat dari springboard ke lingkaran target"

Output:
Deskripsi: Melompat dari springboard dengan pendaratan presisi di lingkaran target.

FMS Focus: * Locomotor: Jumping.
Stability: Landing.

The "Why": Melatih kemampuan anak menggabungkan kekuatan dorongan kaki dengan ketepatan mata agar bisa mendarat pas di titik yang ditentukan.

Aspek Psikologis & Karakter (SEL Integration):
Self-Awareness: Mengenali kekuatan lompatan sendiri dan menyadari emosi (takut/senang) sebelum melompat.
Self-Management: Melatih kontrol impuls dan mengelola rasa frustrasi jika gagal mendarat tepat.
Social Awareness: Mengamati teknik teman dan memberikan ruang aman bagi pelompat berikutnya.
Relationship Skills: Berbagi semangat melalui dukungan positif dan antre dengan sabar.

Aplikasi Kehidupan Nyata & Masa Depan: Refleks mendarat aman saat melompat dari ketinggian (tempat tidur/tangga) dan membangun mentalitas pantang menyerah.

=== CONTOH 2 ===
Input: "Melompat ke samping menghindari noodle"

Output:
Deskripsi: Melompat ke samping (lateral) untuk menghindari rintangan noodle yang digerakkan pelatih.

FMS Focus: * Locomotor: Lateral Jumping.
Stability: Dynamic Balance.

The "Why": Melatih kecepatan gerak kaki ke samping dan kegesitan mata untuk melihat rintangan yang datang tiba-tiba.

Aspek Psikologis & Karakter (SEL Integration):
Self-Awareness: Mengenali batas kecepatan reaksi dan emosi saat mencoba menghindar.
Self-Management: Tetap fokus pada kontrol pendaratan meskipun dalam situasi tertekan/kaget.
Social Awareness: Menghargai bahwa setiap anak memiliki kecepatan reaksi yang berbeda.
Relationship Skills: Membangun kepercayaan pada pelatih dan memberikan sorakan semangat bagi teman.

Aplikasi Kehidupan Nyata & Masa Depan: Refleks menghindari objek tak terduga di keramaian dan dasar agilitas untuk olahraga seperti bulutangkis/tenis.

=== CONTOH 3 ===
Input: "Berdiri di balance board menghindari noodle sambil ucapkan RESPECT"

Output:
Deskripsi: Berdiri di atas balance board menghindari noodle (Kanan, Kiri, Atas). Ucapkan "RESPECT" saat menunduk.

FMS Focus: * Stability: Dynamic Balance.
Non-Locomotor: Bending/Dodging.

The "Why": Melatih tubuh agar tetap tegak di tempat yang tidak stabil, sambil melatih fokus mendengarkan dan melihat perintah pelatih.

Aspek Psikologis & Karakter (SEL Integration):
Self-Awareness: Menyadari posisi keseimbangan tubuh dan volume suara saat berteriak "RESPECT".
Self-Management: Mengelola rasa panik agar tidak jatuh dari papan dan menaati aturan verbal.
Social Awareness: Mengerti arti kata RESPECT sebagai bentuk menghargai orang lain dalam latihan.
Relationship Skills: Memperkuat interaksi verbal positif dengan pelatih.

Aplikasi Kehidupan Nyata & Masa Depan: Keseimbangan di kendaraan umum dan menanamkan nilai hormat sebagai respon otomatis di situasi sulit.

=== CONTOH 4 ===
Input: "Permainan kartu Safe/Unsafe dengan musik dan gerakan arah"

Output:
Deskripsi: Permainan kartu Safe/Unsafe dengan musik. Respon kartu Hijau (Pose Bebas) atau Merah (Stance "STOP" + "NO!").

FMS Focus: * Stability: Static & Dynamic Balance.
Body Awareness: Kesadaran arah (Kiri, Kanan, Atas, Bawah).

The "Why": Melatih anak untuk tahu posisi tubuhnya dan ke arah mana harus bergerak, sekaligus melatih refleks berhenti mendadak.

Aspek Psikologis & Karakter (SEL Integration):
Self-Awareness: Mengenali batas kenyamanan diri (Safe/Unsafe) dan kekuatan suara saat berkata "TIDAK".
Self-Management: Fokus membedakan instruksi arah yang cepat dan menahan diri untuk tetap diam (freeze).
Social Awareness: Memahami konsep "ruang pribadi" (personal space) agar tidak melanggar posisi teman.
Relationship Skills: Melatih komunikasi tegas untuk melindungi diri sendiri.

Aplikasi Kehidupan Nyata & Masa Depan: Navigasi spasial yang baik di jalanan dan membangun memori otot untuk bereaksi tepat terhadap bahaya (Stranger Danger).

=== CONTOH 5 ===
Input: "Berlari zigzag mengambil bola yang dilempar pelatih"

Output:
Deskripsi: Berlari cepat melewati rintangan zigzag untuk mengambil bola yang dilempar pelatih secara acak.

FMS Focus: * Locomotor: Running & Agility.
Manipulative: Catching/Picking up.

The "Why": Melatih kecepatan kaki saat harus berubah-ubah arah dengan cepat dan melatih mata agar sigap mengikuti benda bergerak.

Aspek Psikologis & Karakter (SEL Integration):
Self-Awareness: Menyadari kapasitas kecepatan lari sendiri dan emosi saat mengejar target.
Self-Management: Mengelola energi dan tetap fokus pada bola meskipun ada rintangan di jalan.
Social Awareness: Berbagi ruang lari agar tidak bertabrakan dengan teman lain.
Relationship Skills: Belajar sportif saat bola diambil teman dan berkomunikasi aktif dengan pelatih.

Aplikasi Kehidupan Nyata & Masa Depan: Kemampuan mengambil barang jatuh dengan cepat dan fondasi penting untuk olahraga bola beregu.

=== INSTRUKSI ===
Berdasarkan contoh-contoh di atas, ubah input latihan menjadi format yang sama dengan:
1. Deskripsi yang ringkas namun jelas menggambarkan aktivitas
2. FMS Focus dengan kategori utama (dengan *) dan sub-kategori
3. The "Why" yang menjelaskan manfaat fisik secara konkret
4. SEL Integration yang realistis untuk konteks gym anak-anak
5. Aplikasi Kehidupan Nyata yang praktis dan relevan

Tulis dengan gaya observasional seperti aktivitas nyata di gym anak-anak. Fokus pada kelincahan, refleks, dan aplikasi olahraga nyata.`;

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
          { role: 'user', content: `Ubah latihan berikut ke format objektif yang lengkap:\n\n${exercise}` }
        ],
        temperature: 0.7,
        max_tokens: 1500,
      }),
    });

    if (!response.ok) {
      const errorText = await response.text();
      console.error('OpenAI API error:', response.status, errorText);
      return new Response(JSON.stringify({ error: 'Failed to enhance objective' }), {
        status: 500,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    const data = await response.json();
    const enhancedText = data.choices[0].message.content;

    return new Response(JSON.stringify({ enhanced: enhancedText }), {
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
