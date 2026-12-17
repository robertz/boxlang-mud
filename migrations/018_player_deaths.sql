CREATE TABLE player_deaths (
	player_id BIGINT NOT NULL,
	mob VARCHAR(64) NOT NULL,
	deaths INT NOT NULL,
	PRIMARY KEY ( player_id, mob ),
	CONSTRAINT fk_player_deaths_player FOREIGN KEY ( player_id ) REFERENCES players ( id ) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
