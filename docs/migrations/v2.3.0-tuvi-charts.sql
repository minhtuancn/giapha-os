-- v2.3.0-tuvi-charts.sql
CREATE TABLE IF NOT EXISTS tuvi_charts (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    member_id UUID NOT NULL REFERENCES persons(id) ON DELETE CASCADE,
    family_id UUID REFERENCES families(id) ON DELETE CASCADE,
    chart_data JSONB NOT NULL,
    chart_hash TEXT NOT NULL,
    ai_analysis JSONB,
    ai_analysis_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    UNIQUE(member_id)
);

CREATE INDEX IF NOT EXISTS idx_tuvi_charts_family ON tuvi_charts(family_id);
