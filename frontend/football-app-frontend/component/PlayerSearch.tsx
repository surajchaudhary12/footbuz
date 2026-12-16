// component/PlayerSearch.tsx
'use client';

import { useState } from 'react';
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Avatar } from "@/components/ui/avatar";
import { Player } from '../types';
import { searchPlayers } from '../utils/api';

import Link from 'next/link';
import Image from 'next/image';

const PlayerSearch: React.FC = () => {
  const [searchTerm, setSearchTerm] = useState('');
  const [players, setPlayers] = useState<Player[]>([]);
  const [loading, setLoading] = useState(false);
  const [failedImageIds, setFailedImageIds] = useState<Set<string>>(new Set());

  const [message, setMessage] = useState('');
  const handleSearch = async () => {
    if (loading) return;
    setMessage('');
    if (!searchTerm.trim()) {
      setMessage("Please enter a search term.");
      setPlayers([]);
      return;
    }

    setLoading(true);
    setPlayers([]);
    setFailedImageIds(new Set());

    try {
      const data = await searchPlayers(searchTerm.trim());
      setPlayers(data);
      if (data.length === 0) {
        setMessage("No players found. Try a different search.");
      }
    } catch {
      setMessage('Search is unavailable. Try again shortly.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="sm:p-4">
      <Card>
        <CardHeader>
          <CardTitle>Player Search</CardTitle>
          <p className="text-sm text-slate-500">Search footballers across leagues and national teams.</p>
        </CardHeader>
        <CardContent>
          <form className="flex items-center gap-2" onSubmit={event => { event.preventDefault(); handleSearch(); }}>
            <Input
              type="text"
              placeholder="Search players..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              aria-label="Player name" maxLength={80} disabled={loading}
            />
            <Button type="submit" disabled={loading}>
              {loading ? 'Searching...' : 'Search'}
            </Button>
          </form>

          <p role="status" className="mt-3 text-sm">{message}</p>
          <div className="mt-4 grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4">
            {players.map(player => (
              <Link href={`/players/${player.player_id}`} key={player.player_id} passHref>
                <Card className="cursor-pointer hover:shadow-lg transition-shadow">
                  <CardContent className="flex flex-col items-center pt-5 text-center">
                    <Avatar className="h-24 w-24 mb-2 relative">
                      {player.photo_url && !failedImageIds.has(player.player_id) ? (
                        <Image 
                          src={player.photo_url} 
                          alt={player.name} 
                          fill
                          className="rounded-full object-cover" 
                          onError={() => {
                            setFailedImageIds((prev) => {
                              const next = new Set(prev);
                              next.add(player.player_id);
                              return next;
                            });
                          }}
                        />
                      ) : (
                        <Image
                          src="/placeholder.svg"
                          alt={`${player.name} placeholder`}
                          fill
                          className="rounded-full object-cover"
                        />
                      )}
                    </Avatar>
                    <h3 className="text-lg font-semibold">{player.name}</h3>
                    <p className="text-sm text-gray-500">{player.position} - {player.team}</p>
                  </CardContent>
                </Card>
              </Link>
            ))}
          </div>
        </CardContent>
      </Card>
    </div>
  );
};

export default PlayerSearch;
