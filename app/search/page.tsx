'use client';
import { AuthGate } from '@/src/features/auth/auth-gate';
import { SearchScreen } from '@/src/features/search/search-screen';
export default function SearchPage(){
  return <AuthGate>{({householdId,user})=><SearchScreen key={user.uid+':'+householdId} householdId={householdId}/>}</AuthGate>;
}
