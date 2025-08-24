-- Multi-Niche Chatbot SaaS Database Schema
-- Created for Supabase PostgreSQL

-- Enable UUID extension
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- Enable Vector extension for embeddings
CREATE EXTENSION IF NOT EXISTS vector;

-- 1. PROFILES TABLE
-- Stores user profile information extending Supabase auth.users
CREATE TABLE IF NOT EXISTS profiles (
    id UUID REFERENCES auth.users(id) PRIMARY KEY,
    email TEXT UNIQUE NOT NULL,
    full_name TEXT,
    avatar_url TEXT,
    role TEXT DEFAULT 'user' CHECK (role IN ('user', 'admin', 'owner')),
    subscription_tier TEXT DEFAULT 'free' CHECK (subscription_tier IN ('free', 'starter', 'pro', 'enterprise')),
    stripe_customer_id TEXT UNIQUE,
    onboarding_completed BOOLEAN DEFAULT FALSE,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- 2. TEAMS TABLE (Multi-tenant support)
-- Each user can be part of multiple teams, teams can have multiple chatbots
CREATE TABLE IF NOT EXISTS teams (
    id UUID DEFAULT uuid_generate_v4() PRIMARY KEY,
    name TEXT NOT NULL,
    slug TEXT UNIQUE NOT NULL,
    description TEXT,
    owner_id UUID REFERENCES profiles(id) ON DELETE CASCADE,
    stripe_customer_id TEXT UNIQUE,
    subscription_tier TEXT DEFAULT 'free' CHECK (subscription_tier IN ('free', 'starter', 'pro', 'enterprise')),
    max_chatbots INTEGER DEFAULT 1,
    max_monthly_messages INTEGER DEFAULT 100,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- 3. TEAM MEMBERS TABLE
-- Junction table for team membership
CREATE TABLE IF NOT EXISTS team_members (
    id UUID DEFAULT uuid_generate_v4() PRIMARY KEY,
    team_id UUID REFERENCES teams(id) ON DELETE CASCADE,
    user_id UUID REFERENCES profiles(id) ON DELETE CASCADE,
    role TEXT DEFAULT 'member' CHECK (role IN ('member', 'admin', 'owner')),
    joined_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    UNIQUE(team_id, user_id)
);

-- 4. CHATBOTS TABLE
-- Each chatbot belongs to a team and represents a niche-specific bot
CREATE TABLE IF NOT EXISTS chatbots (
    id UUID DEFAULT uuid_generate_v4() PRIMARY KEY,
    team_id UUID REFERENCES teams(id) ON DELETE CASCADE,
    name TEXT NOT NULL,
    description TEXT,
    niche TEXT, -- e.g., 'real_estate', 'legal', 'healthcare', 'general'
    
    -- Configuration
    embedding_code TEXT, -- Unique script tag for website embedding
    custom_css JSONB DEFAULT '{}',
    branding JSONB DEFAULT '{}', -- logo, colors, etc.
    
    -- Behavior settings
    welcome_message TEXT DEFAULT 'Hi! How can I help you today?',
    fallback_message TEXT DEFAULT 'I''m sorry, I don''t understand. Could you rephrase that?',
    booking_enabled BOOLEAN DEFAULT TRUE,
    booking_calendar_url TEXT, -- Cal.com booking link
    
    -- AI Configuration
    model_config JSONB DEFAULT '{}', -- LiteLLM model preferences
    system_prompt TEXT,
    max_tokens INTEGER DEFAULT 500,
    temperature DECIMAL(2,1) DEFAULT 0.7,
    
    -- Status
    is_active BOOLEAN DEFAULT TRUE,
    is_trained BOOLEAN DEFAULT FALSE,
    training_status TEXT DEFAULT 'pending' CHECK (training_status IN ('pending', 'training', 'completed', 'failed')),
    last_trained_at TIMESTAMP WITH TIME ZONE,
    
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- 5. KNOWLEDGE BASE DOCUMENTS TABLE
-- Stores training documents for each chatbot
CREATE TABLE IF NOT EXISTS kb_docs (
    id UUID DEFAULT uuid_generate_v4() PRIMARY KEY,
    chatbot_id UUID REFERENCES chatbots(id) ON DELETE CASCADE,
    
    -- Document info
    filename TEXT NOT NULL,
    original_filename TEXT NOT NULL,
    file_size INTEGER NOT NULL,
    mime_type TEXT NOT NULL,
    
    -- Storage
    storage_path TEXT NOT NULL, -- Supabase storage path
    storage_bucket TEXT DEFAULT 'chatbot-documents',
    
    -- Processing
    content TEXT, -- Extracted text content
    embedding_vector TEXT, -- Temporary: Will upgrade to VECTOR(1536) when extension is available
    processing_status TEXT DEFAULT 'pending' CHECK (processing_status IN ('pending', 'processing', 'completed', 'failed')),
    processing_error TEXT,
    
    -- Metadata
    metadata JSONB DEFAULT '{}',
    chunk_count INTEGER DEFAULT 0,
    
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- 6. CONVERSATIONS TABLE
-- Stores chat conversations for analytics and training
CREATE TABLE IF NOT EXISTS conversations (
    id UUID DEFAULT uuid_generate_v4() PRIMARY KEY,
    chatbot_id UUID REFERENCES chatbots(id) ON DELETE CASCADE,
    
    -- Session info
    session_id TEXT NOT NULL,
    user_ip INET,
    user_agent TEXT,
    referrer TEXT,
    
    -- Conversation data
    messages JSONB DEFAULT '[]', -- Array of message objects
    message_count INTEGER DEFAULT 0,
    
    -- Outcome tracking
    booking_triggered BOOLEAN DEFAULT FALSE,
    booking_completed BOOLEAN DEFAULT FALSE,
    satisfaction_rating INTEGER CHECK (satisfaction_rating >= 1 AND satisfaction_rating <= 5),
    
    -- Timestamps
    started_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    ended_at TIMESTAMP WITH TIME ZONE,
    duration_seconds INTEGER,
    
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- 7. BOOKINGS TABLE
-- Stores call booking information from chatbots
CREATE TABLE IF NOT EXISTS bookings (
    id UUID DEFAULT uuid_generate_v4() PRIMARY KEY,
    chatbot_id UUID REFERENCES chatbots(id) ON DELETE CASCADE,
    conversation_id UUID REFERENCES conversations(id) ON DELETE SET NULL,
    
    -- Booking details
    customer_name TEXT NOT NULL,
    customer_email TEXT NOT NULL,
    customer_phone TEXT,
    
    -- Calendar integration
    cal_com_booking_id TEXT UNIQUE, -- Cal.com booking reference
    calendar_event_id TEXT,
    
    -- Scheduling
    scheduled_at TIMESTAMP WITH TIME ZONE NOT NULL,
    duration_minutes INTEGER DEFAULT 30,
    timezone TEXT NOT NULL,
    
    -- Status
    status TEXT DEFAULT 'scheduled' CHECK (status IN ('scheduled', 'completed', 'cancelled', 'no_show')),
    cancellation_reason TEXT,
    
    -- Metadata
    metadata JSONB DEFAULT '{}',
    
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- 8. SUBSCRIPTIONS TABLE
-- Stripe subscription management
CREATE TABLE IF NOT EXISTS subscriptions (
    id UUID DEFAULT uuid_generate_v4() PRIMARY KEY,
    team_id UUID REFERENCES teams(id) ON DELETE CASCADE,
    
    -- Stripe details
    stripe_subscription_id TEXT UNIQUE NOT NULL,
    stripe_customer_id TEXT NOT NULL,
    stripe_price_id TEXT NOT NULL,
    
    -- Subscription info
    tier TEXT NOT NULL CHECK (tier IN ('starter', 'pro', 'enterprise')),
    status TEXT NOT NULL CHECK (status IN ('active', 'past_due', 'canceled', 'unpaid')),
    
    -- Billing
    current_period_start TIMESTAMP WITH TIME ZONE NOT NULL,
    current_period_end TIMESTAMP WITH TIME ZONE NOT NULL,
    cancel_at_period_end BOOLEAN DEFAULT FALSE,
    
    -- Usage limits
    monthly_message_limit INTEGER NOT NULL,
    chatbot_limit INTEGER NOT NULL,
    
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- 9. API USAGE TRACKING TABLE
-- Critical for cost management and profitability
CREATE TABLE IF NOT EXISTS api_usage_tracking (
    id UUID DEFAULT uuid_generate_v4() PRIMARY KEY,
    team_id UUID REFERENCES teams(id) ON DELETE CASCADE,
    chatbot_id UUID REFERENCES chatbots(id) ON DELETE CASCADE,
    conversation_id UUID REFERENCES conversations(id) ON DELETE SET NULL,
    
    -- API details
    provider TEXT NOT NULL, -- 'openrouter', 'openai', 'anthropic', etc.
    model TEXT NOT NULL, -- 'deepseek/deepseek-r1-0528:free', etc.
    endpoint TEXT NOT NULL, -- '/chat/completions', etc.
    
    -- Usage metrics
    prompt_tokens INTEGER NOT NULL DEFAULT 0,
    completion_tokens INTEGER NOT NULL DEFAULT 0,
    total_tokens INTEGER NOT NULL DEFAULT 0,
    
    -- Cost tracking
    cost_usd DECIMAL(10, 6) DEFAULT 0, -- Precise cost tracking
    cached BOOLEAN DEFAULT FALSE, -- Was this response cached?
    
    -- Performance
    response_time_ms INTEGER,
    
    -- Metadata
    request_id TEXT,
    metadata JSONB DEFAULT '{}',
    
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- 10. ANALYTICS EVENTS TABLE
-- For Plausible Analytics and custom event tracking
CREATE TABLE IF NOT EXISTS analytics_events (
    id UUID DEFAULT uuid_generate_v4() PRIMARY KEY,
    chatbot_id UUID REFERENCES chatbots(id) ON DELETE CASCADE,
    
    -- Event details
    event_name TEXT NOT NULL, -- 'chatbot_loaded', 'message_sent', 'booking_clicked', etc.
    properties JSONB DEFAULT '{}',
    
    -- User context
    session_id TEXT,
    user_ip INET,
    user_agent TEXT,
    referrer TEXT,
    
    -- Page context
    page_url TEXT,
    page_title TEXT,
    
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- INDEXES for performance
CREATE INDEX IF NOT EXISTS idx_profiles_email ON profiles(email);
CREATE INDEX IF NOT EXISTS idx_profiles_stripe_customer_id ON profiles(stripe_customer_id);

CREATE INDEX IF NOT EXISTS idx_teams_owner_id ON teams(owner_id);
CREATE INDEX IF NOT EXISTS idx_teams_slug ON teams(slug);

CREATE INDEX IF NOT EXISTS idx_team_members_team_id ON team_members(team_id);
CREATE INDEX IF NOT EXISTS idx_team_members_user_id ON team_members(user_id);

CREATE INDEX IF NOT EXISTS idx_chatbots_team_id ON chatbots(team_id);
CREATE INDEX IF NOT EXISTS idx_chatbots_active ON chatbots(is_active);

CREATE INDEX IF NOT EXISTS idx_kb_docs_chatbot_id ON kb_docs(chatbot_id);
CREATE INDEX IF NOT EXISTS idx_kb_docs_status ON kb_docs(processing_status);

CREATE INDEX IF NOT EXISTS idx_conversations_chatbot_id ON conversations(chatbot_id);
CREATE INDEX IF NOT EXISTS idx_conversations_session_id ON conversations(session_id);
CREATE INDEX IF NOT EXISTS idx_conversations_started_at ON conversations(started_at);

CREATE INDEX IF NOT EXISTS idx_bookings_chatbot_id ON bookings(chatbot_id);
CREATE INDEX IF NOT EXISTS idx_bookings_status ON bookings(status);
CREATE INDEX IF NOT EXISTS idx_bookings_scheduled_at ON bookings(scheduled_at);

CREATE INDEX IF NOT EXISTS idx_subscriptions_team_id ON subscriptions(team_id);
CREATE INDEX IF NOT EXISTS idx_subscriptions_stripe_subscription_id ON subscriptions(stripe_subscription_id);

CREATE INDEX IF NOT EXISTS idx_api_usage_team_id ON api_usage_tracking(team_id);
CREATE INDEX IF NOT EXISTS idx_api_usage_chatbot_id ON api_usage_tracking(chatbot_id);
CREATE INDEX IF NOT EXISTS idx_api_usage_created_at ON api_usage_tracking(created_at);

CREATE INDEX IF NOT EXISTS idx_analytics_events_chatbot_id ON analytics_events(chatbot_id);
CREATE INDEX IF NOT EXISTS idx_analytics_events_created_at ON analytics_events(created_at);

-- ROW LEVEL SECURITY (RLS) Policies
-- Enable RLS on all tables
ALTER TABLE profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE teams ENABLE ROW LEVEL SECURITY;
ALTER TABLE team_members ENABLE ROW LEVEL SECURITY;
ALTER TABLE chatbots ENABLE ROW LEVEL SECURITY;
ALTER TABLE kb_docs ENABLE ROW LEVEL SECURITY;
ALTER TABLE conversations ENABLE ROW LEVEL SECURITY;
ALTER TABLE bookings ENABLE ROW LEVEL SECURITY;
ALTER TABLE subscriptions ENABLE ROW LEVEL SECURITY;
ALTER TABLE api_usage_tracking ENABLE ROW LEVEL SECURITY;
ALTER TABLE analytics_events ENABLE ROW LEVEL SECURITY;

-- PROFILES: Users can only access their own profile
CREATE POLICY "Users can view own profile" ON profiles FOR SELECT USING (auth.uid() = id);
CREATE POLICY "Users can update own profile" ON profiles FOR UPDATE USING (auth.uid() = id);

-- TEAMS: Users can access teams they're members of
CREATE POLICY "Users can view their teams" ON teams FOR SELECT USING (
    auth.uid() IN (
        SELECT user_id FROM team_members WHERE team_id = teams.id
    )
);

-- TEAM_MEMBERS: Users can view team members of their teams
CREATE POLICY "Users can view team members" ON team_members FOR SELECT USING (
    auth.uid() = user_id OR 
    auth.uid() IN (
        SELECT user_id FROM team_members tm WHERE tm.team_id = team_members.team_id
    )
);

-- CHATBOTS: Users can access chatbots from their teams
CREATE POLICY "Users can view team chatbots" ON chatbots FOR SELECT USING (
    team_id IN (
        SELECT team_id FROM team_members WHERE user_id = auth.uid()
    )
);

-- Similar policies for other tables...
-- (Additional RLS policies can be added as needed)

-- FUNCTIONS for automation
-- Function to update updated_at timestamp
CREATE OR REPLACE FUNCTION update_updated_at()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = NOW();
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Triggers for updated_at
CREATE TRIGGER update_profiles_updated_at BEFORE UPDATE ON profiles FOR EACH ROW EXECUTE FUNCTION update_updated_at();
CREATE TRIGGER update_teams_updated_at BEFORE UPDATE ON teams FOR EACH ROW EXECUTE FUNCTION update_updated_at();
CREATE TRIGGER update_chatbots_updated_at BEFORE UPDATE ON chatbots FOR EACH ROW EXECUTE FUNCTION update_updated_at();
CREATE TRIGGER update_kb_docs_updated_at BEFORE UPDATE ON kb_docs FOR EACH ROW EXECUTE FUNCTION update_updated_at();
CREATE TRIGGER update_conversations_updated_at BEFORE UPDATE ON conversations FOR EACH ROW EXECUTE FUNCTION update_updated_at();
CREATE TRIGGER update_bookings_updated_at BEFORE UPDATE ON bookings FOR EACH ROW EXECUTE FUNCTION update_updated_at();
CREATE TRIGGER update_subscriptions_updated_at BEFORE UPDATE ON subscriptions FOR EACH ROW EXECUTE FUNCTION update_updated_at();

-- Function to generate embedding codes for chatbots
CREATE OR REPLACE FUNCTION generate_embedding_code()
RETURNS TRIGGER AS $$
BEGIN
    IF NEW.embedding_code IS NULL THEN
        NEW.embedding_code := 'chatbot-' || substring(NEW.id::text from 1 for 8);
    END IF;
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER generate_chatbot_embedding_code BEFORE INSERT ON chatbots FOR EACH ROW EXECUTE FUNCTION generate_embedding_code();

-- Sample data for testing (optional)
-- INSERT INTO profiles (id, email, full_name, role) VALUES 
--     ('00000000-0000-0000-0000-000000000001', 'admin@example.com', 'Admin User', 'admin');

COMMENT ON TABLE profiles IS 'User profiles extending Supabase auth.users';
COMMENT ON TABLE teams IS 'Multi-tenant teams that own chatbots';
COMMENT ON TABLE chatbots IS 'Niche-specific chatbots for website embedding';
COMMENT ON TABLE kb_docs IS 'Knowledge base documents for chatbot training';
COMMENT ON TABLE conversations IS 'Chat conversations for analytics';
COMMENT ON TABLE bookings IS 'Call bookings triggered from chatbots';
COMMENT ON TABLE subscriptions IS 'Stripe subscription management';
COMMENT ON TABLE api_usage_tracking IS 'Critical for API cost management and profitability';
COMMENT ON TABLE analytics_events IS 'Custom analytics events for Plausible integration';