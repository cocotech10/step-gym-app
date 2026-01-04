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

Format output harus persis seperti ini:

Deskripsi: [Deskripsi detail aktivitas dengan konteks situasional, peran pelatih, dan elemen reaksi dinamis]

FMS Focus: * [Kategori]: [Keterampilan spesifik].
[Kategori lain]: [Keterampilan spesifik].

The "Why": [Penjelasan mengapa latihan ini penting untuk perkembangan fisik anak]

Aspek Psikologis & Karakter (SEL Integration):
Self-Awareness: [Bagaimana anak mengenali kemampuan dan emosi mereka sendiri]
Self-Management: [Bagaimana anak mengatur fokus dan kontrol diri]
Social Awareness: [Bagaimana anak memahami perbedaan kemampuan antar teman]
Relationship Skills: [Bagaimana anak membangun kepercayaan dan mendukung teman]

Aplikasi Kehidupan Nyata & Masa Depan: [Bagaimana keterampilan ini berlaku dalam kehidupan sehari-hari dan olahraga]

Tulis dengan gaya observasional dan kontekstual, seperti aktivitas di gym anak-anak. Sertakan detail dinamis (reaksi tiba-tiba, peran pelatih, tekanan situasional), fokus pada kelincahan, refleks, dan aplikasi olahraga nyata. SEL harus secara realistis membahas emosi anak-anak dan perbedaan kemampuan.`;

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
