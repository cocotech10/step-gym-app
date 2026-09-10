import "https://deno.land/x/xhr@0.1.0/mod.ts";
import { serve } from "https://deno.land/std@0.168.0/http/server.ts";

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const { notes, type, studentName, periodDates, progressContext } = await req.json();

    // Input validation
    if (!notes || typeof notes !== 'string' || notes.length > 5000) {
      return new Response(JSON.stringify({ error: 'Invalid notes: must be a string under 5000 characters' }), {
        status: 400,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    if (!type || !['development_feedback', 'future_planning'].includes(type)) {
      return new Response(JSON.stringify({ error: 'Invalid type: must be development_feedback or future_planning' }), {
        status: 400,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }
    
    const OPENAI_API_KEY = Deno.env.get('OPENAI_API_KEY');
    if (!OPENAI_API_KEY) {
      throw new Error('OPENAI_API_KEY is not configured');
    }

    console.log(`Enhancing ${type} notes for student: ${studentName}`);

    const systemPrompt = type === 'development_feedback' 
      ? `You are an expert early childhood education specialist. Your task is to enhance and expand development feedback notes for a student's progress report. 
         Make the feedback:
         - Professional and constructive
         - Specific and actionable
         - Parent-friendly and encouraging
         - Based on the provided observations, star ratings, and sub-aspect notes
         - Reflect the evaluator's sub-aspect notes and ratings accurately when available
         Keep the enhanced version around 150-200 words.
         IMPORTANT: Do not use any markdown formatting such as **bold**, *italic*, or bullet points. Write in plain text only.`
      : `You are an expert early childhood education specialist. Your task is to enhance and expand future planning notes for a student's skill development.
         Make the planning:
         - Goal-oriented with specific milestones
         - Age-appropriate activities
         - Parent-friendly with suggestions for home practice
         - Actionable and measurable
         - Informed by the provided ratings and evaluator sub-aspect notes
         Keep the enhanced version around 150-200 words.
         IMPORTANT: Do not use any markdown formatting such as **bold**, *italic*, or bullet points. Write in plain text only.`;

    const contextBlock =
      typeof progressContext === 'string' && progressContext.trim()
        ? `\n\nEvaluation context (ratings, scores, and sub-aspect notes — use these to ground your writing):\n${progressContext.trim()}\n`
        : '';

    const userPrompt = `Student: ${studentName}
Progress Period: ${periodDates}
${contextBlock}
Original notes to enhance:
${notes}

Please enhance these notes into a professional ${type === 'development_feedback' ? 'development feedback' : 'future planning'} section for the student's progress report. Incorporate relevant rating levels and evaluator notes from the context when available.`;

    const response = await fetch('https://api.openai.com/v1/chat/completions', {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${OPENAI_API_KEY}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        model: 'gpt-4o-mini',
        messages: [
          { role: 'system', content: systemPrompt },
          { role: 'user', content: userPrompt }
        ],
        temperature: 0.7,
        max_tokens: 500,
      }),
    });

    if (!response.ok) {
      const errorText = await response.text();
      console.error('OpenAI API error:', response.status, errorText);
      throw new Error(`OpenAI API error: ${response.status}`);
    }

    const data = await response.json();
    const enhancedNotes = data.choices?.[0]?.message?.content;

    if (!enhancedNotes) {
      throw new Error('No content returned from OpenAI');
    }

    console.log('Notes enhanced successfully');

    return new Response(JSON.stringify({ enhancedNotes }), {
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });

  } catch (error: unknown) {
    console.error('Error enhancing notes:', error);
    const errorMessage = error instanceof Error ? error.message : 'Unknown error';
    return new Response(JSON.stringify({ error: errorMessage }), {
      status: 500,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  }
});
