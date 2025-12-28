import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    // JWT is verified automatically by Supabase when verify_jwt = true
    // Get the authorization header for user context
    const authHeader = req.headers.get('Authorization');
    if (!authHeader) {
      console.error('No authorization header provided');
      return new Response(JSON.stringify({ error: 'Unauthorized: No authorization header' }), {
        status: 401,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    // Create Supabase client with the user's JWT for authorization checks
    const supabaseUrl = Deno.env.get('SUPABASE_URL')!;
    const supabaseAnonKey = Deno.env.get('SUPABASE_ANON_KEY')!;
    const supabase = createClient(supabaseUrl, supabaseAnonKey, {
      global: {
        headers: { Authorization: authHeader },
      },
    });

    // Get the authenticated user (JWT already verified by Supabase)
    const { data: { user }, error: authError } = await supabase.auth.getUser();
    if (authError || !user) {
      console.error('Failed to get user:', authError?.message);
      return new Response(JSON.stringify({ error: 'Unauthorized: Invalid user' }), {
        status: 401,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    console.log(`Authenticated user: ${user.id}`);

    // Check if user has staff role (admin or teacher)
    const { data: roleData, error: roleError } = await supabase
      .from('user_roles')
      .select('role')
      .eq('user_id', user.id)
      .in('role', ['admin', 'teacher'])
      .single();

    if (roleError || !roleData) {
      console.error('User does not have required role:', roleError?.message);
      return new Response(JSON.stringify({ error: 'Forbidden: Insufficient permissions' }), {
        status: 403,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    console.log(`User role verified: ${roleData.role}`);

    const { notes, type, studentName, periodDates } = await req.json();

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

    console.log(`Enhancing ${type} notes for student: ${studentName} by user: ${user.email}`);

    const systemPrompt = type === 'development_feedback' 
      ? `You are an expert early childhood education specialist. Your task is to enhance and expand development feedback notes for a student's progress report. 
         Make the feedback:
         - Professional and constructive
         - Specific and actionable
         - Parent-friendly and encouraging
         - Based on the provided observations
         Keep the enhanced version around 150-200 words.`
      : `You are an expert early childhood education specialist. Your task is to enhance and expand future planning notes for a student's skill development.
         Make the planning:
         - Goal-oriented with specific milestones
         - Age-appropriate activities
         - Parent-friendly with suggestions for home practice
         - Actionable and measurable
         Keep the enhanced version around 150-200 words.`;

    const userPrompt = `Student: ${studentName}
Progress Period: ${periodDates}

Original notes to enhance:
${notes}

Please enhance these notes into a professional ${type === 'development_feedback' ? 'development feedback' : 'future planning'} section for the student's progress report.`;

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

    console.log(`Notes enhanced successfully for user: ${user.email}`);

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
