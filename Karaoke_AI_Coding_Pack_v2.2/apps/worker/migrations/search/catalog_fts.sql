CREATE VIRTUAL TABLE catalog_fts USING fts5(song_id UNINDEXED,normalized_title,normalized_artist,tokenize='unicode61');
