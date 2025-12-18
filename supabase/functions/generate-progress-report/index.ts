import "https://deno.land/x/xhr@0.1.0/mod.ts";
import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

serve(async (req) => {
  // Handle CORS preflight requests
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const openAIApiKey = Deno.env.get("OPENAI_API_KEY");
    if (!openAIApiKey) {
      throw new Error("OPENAI_API_KEY is not configured");
    }

    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const supabaseKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
    const supabase = createClient(supabaseUrl, supabaseKey);

    const { studentId, studentName, records } = await req.json();

    if (!studentId || !studentName || !records || records.length === 0) {
      throw new Error("Missing required fields: studentId, studentName, and records");
    }

    console.log(`Generating progress report for student: ${studentName} with ${records.length} records`);

    // Format records for the prompt
    const recordsText = records
      .map((r: { date: string; description: string }) => `- ${r.date}: ${r.description}`)
      .join("\n");

    const prompt = `Kamu adalah spesialis laporan perkembangan pendidikan. Berdasarkan catatan observasi berikut untuk siswa bernama ${studentName}, buatlah laporan perkembangan komprehensif yang merangkum perkembangan, pencapaian, area pertumbuhan, dan rekomendasi mereka.

Catatan Observasi:
${recordsText}

Harap berikan laporan yang terstruktur dengan baik yang mencakup:
1. Ringkasan Perkembangan Keseluruhan
2. Pencapaian dan Kekuatan Utama
3. Area Pengembangan
4. Rekomendasi untuk Pertumbuhan di Masa Depan

Gunakan bahasa Indonesia yang baik dan benar. Jaga nada profesional namun hangat dan mendorong.`;

    // Call OpenAI API
    const response = await fetch("https://api.openai.com/v1/chat/completions", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${openAIApiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        model: "gpt-4o-mini",
        messages: [
          {
            role: "system",
            content: "Kamu adalah ahli dalam perkembangan anak dan pendidikan, dengan spesialisasi dalam membuat laporan perkembangan yang detail dan mendalam untuk siswa. Selalu gunakan bahasa Indonesia yang baik dan benar dalam semua responsmu.",
          },
          {
            role: "user",
            content: prompt,
          },
        ],
        max_tokens: 2000,
        temperature: 0.7,
      }),
    });

    if (!response.ok) {
      const errorText = await response.text();
      console.error("OpenAI API error:", response.status, errorText);
      throw new Error(`OpenAI API error: ${response.status}`);
    }

    const data = await response.json();
    const reportContent = data.choices[0].message.content;

    // Save the report to the database
    const reportTitle = `Progress Report - ${new Date().toLocaleDateString("en-US", {
      year: "numeric",
      month: "long",
      day: "numeric",
    })}`;

    const { data: savedReport, error: saveError } = await supabase
      .from("student_progress_reports")
      .insert({
        student_id: studentId,
        report_title: reportTitle,
        report_content: reportContent,
      })
      .select()
      .single();

    if (saveError) {
      console.error("Error saving report:", saveError);
      throw new Error("Failed to save report to database");
    }

    console.log(`Report saved successfully with id: ${savedReport.id}`);

    return new Response(
      JSON.stringify({
        success: true,
        report: savedReport,
      }),
      {
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      }
    );
  } catch (error) {
    console.error("Error in generate-progress-report function:", error);
    return new Response(
      JSON.stringify({
        error: error instanceof Error ? error.message : "Unknown error",
      }),
      {
        status: 500,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      }
    );
  }
});
