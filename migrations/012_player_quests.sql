CREATE TABLE player_quests (
	id BIGINT NOT NULL AUTO_INCREMENT PRIMARY KEY,
	player_id BIGINT NOT NULL,
	quest VARCHAR(64) NOT NULL,
	progress INT NOT NULL DEFAULT 0,
	done TINYINT NOT NULL DEFAULT 0,
	UNIQUE KEY ux_player_quests ( player_id, quest ),
	CONSTRAINT fk_player_quests_player FOREIGN KEY ( player_id ) REFERENCES players ( id ) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
