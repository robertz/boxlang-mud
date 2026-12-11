CREATE TABLE player_aliases (
	id BIGINT NOT NULL AUTO_INCREMENT PRIMARY KEY,
	player_id BIGINT NOT NULL,
	position INT NOT NULL,
	name VARCHAR(12) NOT NULL,
	expansion VARCHAR(80) NOT NULL,
	KEY ix_player_aliases_player ( player_id, position ),
	CONSTRAINT fk_player_aliases_player FOREIGN KEY ( player_id ) REFERENCES players ( id ) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
