CREATE INDEX IF NOT EXISTS idx_escalonamento_origem_destino_id ON escalonamento (nivel_origem, nivel_destino, id);
CREATE INDEX IF NOT EXISTS idx_escalonamento_destino_id ON escalonamento (nivel_destino, id);
ANALYZE escalonamento;
