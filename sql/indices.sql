CREATE INDEX IF NOT EXISTS idx_escalonamento_origem_destino_id ON escalonamento (nivel_origem, nivel_destino, id);
CREATE INDEX IF NOT EXISTS idx_escalonamento_destino_id ON escalonamento (nivel_destino, id);
CREATE INDEX IF NOT EXISTS idx_escalonamento_piap_id ON escalonamento (piap_id, id);
CREATE INDEX IF NOT EXISTS idx_comentario_entidade_recentes ON comentario (entidade_tipo, entidade_id, criado_em DESC, id);
CREATE INDEX IF NOT EXISTS idx_piap_status_maiusculo_id ON piap (UPPER(status), id);
ANALYZE escalonamento;
ANALYZE comentario;
ANALYZE piap;
