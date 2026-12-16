ALTER TABLE players ADD COLUMN vault_gold INT NOT NULL DEFAULT 0, ADD COLUMN work_mob VARCHAR(64) NOT NULL DEFAULT '', ADD COLUMN work_progress INT NOT NULL DEFAULT 0, ADD COLUMN work_paid VARCHAR(10) NOT NULL DEFAULT '';
CREATE TABLE player_vault (
	id BIGINT NOT NULL AUTO_INCREMENT PRIMARY KEY,
	player_id BIGINT NOT NULL,
	position INT NOT NULL,
	item VARCHAR(64) NOT NULL,
	quantity INT NOT NULL,
	KEY ix_player_vault_player ( player_id, position ),
	CONSTRAINT fk_player_vault_player FOREIGN KEY ( player_id ) REFERENCES players ( id ) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
