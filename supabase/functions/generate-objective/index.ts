import "https://deno.land/x/xhr@0.1.0/mod.ts";
import { serve } from "https://deno.land/std@0.168.0/http/server.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type",
};

const SUB_ASPECTS = {
  body_management: ["balance_static", "balance_dynamic", "rolling", "hanging", "posture"],
  locomotor_skills: ["running", "jumping", "hopping", "skipping"],
  object_control: ["throwing", "catching", "kicking", "visual_motor_coordination"],
  social_emotional: ["self_awareness", "self_management_regulation", "social_awareness", "relationship_skills"],
};

serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const { description } = await req.json();

    if (!description || typeof description !== "string") {
      return new Response(
        JSON.stringify({ error: "Description is required" }),
        { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    const openAIApiKey = Deno.env.get("OPENAI_API_KEY");
    if (!openAIApiKey) {
      throw new Error("OPENAI_API_KEY is not configured");
    }

    const allSubAspects = Object.entries(SUB_ASPECTS).flatMap(([category, aspects]) =>
      aspects.map(a => `${category}:${a}`)
    );

    const systemPrompt = `You are an expert in child physical education and motor skill development. Given an objective description, generate a comprehensive exercise objective with all required sections.

You must respond with a valid JSON object containing these exact fields:
- title: A concise, descriptive title for the exercise (e.g., "Side Jump: Noodle Obstacle Avoidance")
- subAspects: An array of relevant sub-aspect keys from this list: ${allSubAspects.join(", ")}
- deskripsi: A brief description of the exercise activity in Indonesian
- fmsFocus: Fundamental Movement Skills focus (e.g., "Locomotor: Lateral Jumping. Stability: Dynamic Balance.")
- theWhy: Physical benefits explanation in Indonesian
- selIntegration: Social-Emotional Learning integration with aspects like Self-Awareness, Self-Management, Social Awareness, Relationship Skills
- realLifeApplication: Real-life and future application in Indonesian

Example response format:
{
  "title": "Side Jump: Noodle Obstacle Avoidance",
  "subAspects": ["locomotor_skills:jumping", "body_management:balance_dynamic"],
  "deskripsi": "Anak-anak melompat ke samping melewati rintangan noodle yang diletakkan di lantai.",
  "fmsFocus": "Locomotor: Lateral Jumping. Stability: Dynamic Balance.",
  "theWhy": "Latihan ini meningkatkan koordinasi, keseimbangan dinamis, dan kekuatan kaki.",
  "selIntegration": "Self-Awareness: Anak mengenali kemampuan tubuhnya. Self-Management: Anak belajar mengontrol gerakan.",
  "realLifeApplication": "Kemampuan melompat berguna saat bermain olahraga dan menghindari rintangan di kehidupan sehari-hari."
}`;

    const response = await fetch("https://api.openai.com/v1/chat/completions", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${openAIApiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        model: "gpt-4o-mini",
        messages: [
          { role: "system", content: systemPrompt },
          { role: "user", content: `Generate a complete exercise objective based on this description: "${description}"` },
        ],
        temperature: 0.7,
        response_format: { type: "json_object" },
      }),
    });

    if (!response.ok) {
      const errorText = await response.text();
      console.error("OpenAI API error:", errorText);
      throw new Error(`OpenAI API error: ${response.status}`);
    }

    const data = await response.json();
    const content = data.choices[0]?.message?.content;

    if (!content) {
      throw new Error("No content in OpenAI response");
    }

    const generated = JSON.parse(content);

    // Parse subAspects to extract just the aspect keys
    const parsedSubAspects = (generated.subAspects || []).map((sa: string) => {
      const parts = sa.split(":");
      return parts.length > 1 ? parts[1] : sa;
    });

    return new Response(
      JSON.stringify({
        title: generated.title || "",
        subAspects: parsedSubAspects,
        deskripsi: generated.deskripsi || "",
        fmsFocus: generated.fmsFocus || "",
        theWhy: generated.theWhy || "",
        selIntegration: generated.selIntegration || "",
        realLifeApplication: generated.realLifeApplication || "",
      }),
      { headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  } catch (error) {
    console.error("Error in generate-objective function:", error);
    const errorMessage = error instanceof Error ? error.message : "Failed to generate objective";
    return new Response(
      JSON.stringify({ error: errorMessage }),
      { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  }
});
