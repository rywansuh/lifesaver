import React, { useMemo, useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { Slider } from "@/components/ui/slider";
import { Badge } from "@/components/ui/badge";
import { DollarSign, Car, ShieldQuestion, Users, CheckCircle2, XCircle, Wallet, TriangleAlert } from "lucide-react";

/**
 * ⚠️ IMPORTANT DISCLAIMER (for demo only)
 * ----------------------------------------------------------
 * This UI is a **non-functional demo** of a peer-to-peer risk pooling concept.
 * Operating anything like this in the real world would likely constitute
 * insurance and be subject to stringent regulations, licensing, reserves,
 * claims handling rules, solvency capital, KYC/AML, tax, consumer protection,
 * data privacy, and many other legal requirements. Do **not** deploy this
 * without expert legal, compliance, and actuarial guidance.
 * ----------------------------------------------------------
 */

// -----------------------------
// Types
// -----------------------------

/** User can be a Driver, Backer, or both (for demo simplicity). */
const Roles = {
  DRIVER: "DRIVER",
  BACKER: "BACKER",
};

/** Minimal user profile */
function uid() {
  return Math.random().toString(36).slice(2, 10);
}

// -----------------------------
// Mock Scoring & Utilities
// -----------------------------

function pseudoRiskScore(driver) {
  // Extremely naive illustrative score (0 = risky, 100 = safest)
  // Better: use actuarial-grade features and models (ABSENT here by design)
  const base = 50;
  const ageBoost = driver.age ? Math.max(0, Math.min(20, driver.age - 18)) : 0;
  const yearsBoost = driver.yearsLicensed ? Math.min(15, driver.yearsLicensed) : 0;
  const violationPenalty = (driver.violations || 0) * 8;
  const mileagePenalty = driver.annualMileage ? Math.min(20, driver.annualMileage / 5000) : 0;
  const claimPenalty = (driver.priorClaims || 0) * 10;
  const score = base + ageBoost + yearsBoost - violationPenalty - mileagePenalty - claimPenalty;
  return Math.max(0, Math.min(100, Math.round(score)));
}

function formatCurrency(n) {
  return new Intl.NumberFormat(undefined, { style: "currency", currency: "USD" }).format(n);
}

// -----------------------------
// Main App
// -----------------------------

export default function PeerAutoRiskApp() {
  const [users, setUsers] = useState([]); // {id, name, role, wallet}
  const [drivers, setDrivers] = useState([]); // driver profiles
  const [backers, setBackers] = useState([]); // backer profiles
  const [relationships, setRelationships] = useState([]); // {driverId, backerId, pledgePerMonth, selectedAt}
  const [claims, setClaims] = useState([]); // {id, driverId, amount, description, resolved:boolean}
  const [activeUserId, setActiveUserId] = useState(null);

  const activeUser = useMemo(() => users.find(u => u.id === activeUserId) || null, [users, activeUserId]);

  // ---------------
  // Registration
  // ---------------
  function createUser(name, role) {
    const id = uid();
    const newUser = { id, name, role, wallet: 1000 };
    setUsers(prev => [...prev, newUser]);
    if (role === Roles.BACKER) setBackers(prev => [...prev, { id, bio: "", riskPrefs: 50 }]);
    if (role === Roles.DRIVER) setDrivers(prev => [...prev, { id, city: "", car: "", age: 25, yearsLicensed: 5, violations: 0, priorClaims: 0, annualMileage: 8000, monthlyAsk: 120 }]);
    setActiveUserId(id);
  }

  function updateDriver(id, patch) {
    setDrivers(prev => prev.map(d => (d.id === id ? { ...d, ...patch } : d)));
  }

  function updateBacker(id, patch) {
    setBackers(prev => prev.map(b => (b.id === id ? { ...b, ...patch } : b)));
  }

  // ---------------
  // Matching Flow
  // ---------------
  const candidateDrivers = useMemo(() => {
    if (!activeUser || activeUser.role !== Roles.BACKER) return [];
    // A backer sees drivers they haven't selected yet
    const taken = new Set(relationships.filter(r => r.backerId === activeUser.id).map(r => r.driverId));
    return drivers.filter(d => !taken.has(d.id));
  }, [activeUser, drivers, relationships]);

  function backerPickDriver(driverId, pledgePerMonth) {
    if (!activeUser) return;
    const backerId = activeUser.id;
    const record = { driverId, backerId, pledgePerMonth, selectedAt: Date.now() };
    setRelationships(prev => [...prev, record]);
  }

  // ---------------
  // Pool & Payments (simulated)
  // ---------------
  const poolView = useMemo(() => {
    // Aggregate pledges per driver
    const map = new Map();
    relationships.forEach(r => {
      const current = map.get(r.driverId) || { total: 0, entries: [] };
      current.total += r.pledgePerMonth;
      current.entries.push(r);
      map.set(r.driverId, current);
    });
    return map; // driverId -> {total, entries}
  }, [relationships]);

  function simulateMonthlySettlement() {
    // Drivers receive pledged funds into their wallet; backers pay.
    const wallets = new Map(users.map(u => [u.id, u.wallet]));
    relationships.forEach(r => {
      wallets.set(r.backerId, (wallets.get(r.backerId) || 0) - r.pledgePerMonth);
      wallets.set(r.driverId, (wallets.get(r.driverId) || 0) + r.pledgePerMonth);
    });
    setUsers(prev => prev.map(u => ({ ...u, wallet: Math.max(0, Math.round((wallets.get(u.id) || 0) * 100) / 100) })));
  }

  function fileClaim(driverId, amount, description) {
    const id = uid();
    setClaims(prev => [{ id, driverId, amount, description, resolved: false }, ...prev]);
  }

  function resolveClaim(claimId) {
    const claim = claims.find(c => c.id === claimId);
    if (!claim || claim.resolved) return;
    const { driverId, amount } = claim;
    const pool = poolView.get(driverId);
    if (!pool || pool.total <= 0) return;

    // Pro-rata call from backers based on pledged share
    const wallets = new Map(users.map(u => [u.id, u.wallet]));
    const driverWallet = wallets.get(driverId) || 0;

    // Driver pays deductible first (illustrative, fixed $500)
    const deductible = 500;
    const driverPays = Math.min(driverWallet, deductible);
    wallets.set(driverId, driverWallet - driverPays);

    let remaining = Math.max(0, amount - driverPays);

    pool.entries.forEach(r => {
      if (remaining <= 0) return;
      const share = r.pledgePerMonth / pool.total; // weight
      const owed = Math.min(remaining, Math.round(remaining * share * 100) / 100);
      const bw = wallets.get(r.backerId) || 0;
      const take = Math.min(bw, owed);
      wallets.set(r.backerId, bw - take);
      remaining -= take;
    });

    setUsers(prev => prev.map(u => ({ ...u, wallet: Math.max(0, Math.round((wallets.get(u.id) || 0) * 100) / 100) })));
    setClaims(prev => prev.map(c => (c.id === claimId ? { ...c, resolved: true } : c)));
  }

  // Demo seed
  React.useEffect(() => {
    if (users.length === 0) {
      const alice = { id: uid(), name: "Alice (Driver)", role: Roles.DRIVER, wallet: 1200 };
      const bob = { id: uid(), name: "Bob (Backer)", role: Roles.BACKER, wallet: 1500 };
      const cara = { id: uid(), name: "Cara (Backer)", role: Roles.BACKER, wallet: 900 };
      setUsers([alice, bob, cara]);
      setDrivers([{ id: alice.id, city: "San Diego", car: "2018 Honda Civic", age: 29, yearsLicensed: 10, violations: 0, priorClaims: 0, annualMileage: 9000, monthlyAsk: 150 }]);
      setBackers([{ id: bob.id, bio: "Diversified micro-pools", riskPrefs: 65 }, { id: cara.id, bio: "Prefers low mileage drivers", riskPrefs: 70 }]);
      setActiveUserId(bob.id);
    }
  }, []);

  return (
    <div className="min-h-screen bg-gradient-to-b from-slate-50 to-slate-100 p-6">
      <div className="mx-auto max-w-6xl">
        <header className="mb-6 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <Car className="h-8 w-8" />
            <h1 className="text-2xl font-bold">CrowdCover (Demo)</h1>
            <Badge variant="secondary" className="ml-2 flex items-center gap-1"><ShieldQuestion className="h-3 w-3"/> Prototype</Badge>
          </div>
          <div className="flex items-center gap-3">
            <Wallet className="h-5 w-5"/>
            <span className="font-medium">{activeUser ? `${activeUser.name} • ${formatCurrency(activeUser.wallet)}` : "No user"}</span>
          </div>
        </header>

        <AlertBanner/>

        <Tabs defaultValue="market" className="mt-4">
          <TabsList className="grid w-full grid-cols-4">
            <TabsTrigger value="market" className="text-sm">Marketplace</TabsTrigger>
            <TabsTrigger value="driver" className="text-sm">Driver Console</TabsTrigger>
            <TabsTrigger value="backer" className="text-sm">Backer Console</TabsTrigger>
            <TabsTrigger value="admin" className="text-sm">Admin / Claims</TabsTrigger>
          </TabsList>

          <TabsContent value="market" className="mt-6">
            <MarketView
              users={users}
              drivers={drivers}
              backers={backers}
              relationships={relationships}
              poolView={poolView}
            />
          </TabsContent>

          <TabsContent value="driver" className="mt-6">
            <DriverConsole
              users={users}
              drivers={drivers}
              activeUser={activeUser}
              updateDriver={updateDriver}
              relationships={relationships}
              poolView={poolView}
              onFileClaim={fileClaim}
            />
          </TabsContent>

          <TabsContent value="backer" className="mt-6">
            <BackerConsole
              activeUser={activeUser}
              candidateDrivers={candidateDrivers}
              drivers={drivers}
              users={users}
              onPick={backerPickDriver}
              updateBacker={updateBacker}
              relationships={relationships}
            />
          </TabsContent>

          <TabsContent value="admin" className="mt-6">
            <AdminPanel
              users={users}
              setUsers={setUsers}
              onCreateUser={createUser}
              onMonthlySettle={simulateMonthlySettlement}
              claims={claims}
              drivers={drivers}
              resolveClaim={resolveClaim}
              setActiveUserId={setActiveUserId}
            />
          </TabsContent>
        </Tabs>
      </div>
    </div>
  );
}

// -----------------------------
// Subcomponents
// -----------------------------

function AlertBanner(){
  return (
    <div className="mb-4 rounded-2xl border border-amber-300 bg-amber-50 p-4 text-amber-900 shadow-sm">
      <div className="flex items-start gap-3">
        <TriangleAlert className="mt-0.5 h-5 w-5"/>
        <div>
          <p className="font-semibold">Regulatory disclaimer (demo only)</p>
          <p className="text-sm opacity-90">
            This interface simulates a peer-to-peer risk pool. Real deployments are likely regulated as
            insurance. Obtain legal, actuarial, and compliance review before any production use.
          </p>
        </div>
      </div>
    </div>
  );
}

function MarketView({ users, drivers, backers, relationships, poolView }){
  return (
    <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
      {drivers.map(d => {
        const user = users.find(u => u.id === d.id);
        const pool = poolView.get(d.id);
        const backerNames = relationships.filter(r => r.driverId === d.id).map(r => users.find(u => u.id === r.backerId)?.name || "");
        const score = pseudoRiskScore(d);
        return (
          <Card key={d.id} className="rounded-2xl shadow-sm">
            <CardContent className="p-4">
              <div className="flex items-center justify-between">
                <h3 className="text-lg font-semibold">{user?.name || "Driver"}</h3>
                <Badge variant={score >= 70 ? "default" : "secondary"}>Risk {score}</Badge>
              </div>
              <div className="mt-2 text-sm text-slate-600">
                <p>{d.city} • {d.car}</p>
                <p>Age {d.age}, Licensed {d.yearsLicensed}y</p>
                <p>Annual mileage: {d.annualMileage} mi</p>
              </div>
              <div className="mt-3 flex items-center justify-between rounded-xl bg-slate-50 p-3">
                <div className="flex items-center gap-2">
                  <DollarSign className="h-4 w-4"/>
                  <span className="text-sm">Ask: <strong>{formatCurrency(d.monthlyAsk)}/mo</strong></span>
                </div>
                <div className="text-sm">Pool: <strong>{formatCurrency(pool?.total || 0)}/mo</strong></div>
              </div>
              <div className="mt-2 text-xs text-slate-500">
                Backers: {backerNames.length ? backerNames.join(", ") : "—"}
              </div>
            </CardContent>
          </Card>
        );
      })}
    </div>
  );
}

function DriverConsole({ users, drivers, activeUser, updateDriver, relationships, poolView, onFileClaim }){
  if (!activeUser || activeUser.role !== Roles.DRIVER) {
    return (
      <EmptyState
        icon={<Car className="h-6 w-6"/>}
        title="Switch to a driver"
        subtitle="Create or select a driver user in Admin to edit a profile, view your pool, and file claims."
      />
    );
  }
  const d = drivers.find(x => x.id === activeUser.id);
  if (!d) return <p className="text-sm">No driver profile found.</p>;
  const pool = poolView.get(d.id);
  const backerCount = (pool?.entries?.length) || 0;

  return (
    <div className="grid grid-cols-1 gap-6 md:grid-cols-3">
      <Card className="rounded-2xl shadow-sm md:col-span-2">
        <CardContent className="p-5">
          <h3 className="mb-3 text-lg font-semibold">Your driver profile</h3>
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            <LabeledInput label="City" value={d.city} onChange={v => updateDriver(d.id,{city:v})} />
            <LabeledInput label="Car" value={d.car} onChange={v => updateDriver(d.id,{car:v})} />
            <LabeledNumber label="Age" value={d.age} onChange={v => updateDriver(d.id,{age:v})} />
            <LabeledNumber label="Years licensed" value={d.yearsLicensed} onChange={v => updateDriver(d.id,{yearsLicensed:v})} />
            <LabeledNumber label="Violations (last 3y)" value={d.violations} onChange={v => updateDriver(d.id,{violations:v})} />
            <LabeledNumber label="Prior claims (5y)" value={d.priorClaims} onChange={v => updateDriver(d.id,{priorClaims:v})} />
            <LabeledNumber label="Annual mileage" step={500} value={d.annualMileage} onChange={v => updateDriver(d.id,{annualMileage:v})} />
            <LabeledNumber label="Monthly ask ($)" step={10} value={d.monthlyAsk} onChange={v => updateDriver(d.id,{monthlyAsk:v})} />
          </div>
          <div className="mt-4 flex items-center gap-3">
            <Badge variant="secondary">Risk score: {pseudoRiskScore(d)}</Badge>
            <Badge>Backers: {backerCount}</Badge>
            <Badge variant="outline">Pool: {formatCurrency(pool?.total || 0)}/mo</Badge>
          </div>
        </CardContent>
      </Card>

      <Card className="rounded-2xl shadow-sm">
        <CardContent className="p-5">
          <h3 className="mb-3 text-lg font-semibold">File a claim (demo)</h3>
          <ClaimForm onSubmit={(amount, description) => onFileClaim(d.id, amount, description)} />
        </CardContent>
      </Card>
    </div>
  );
}

function BackerConsole({ activeUser, candidateDrivers, drivers, users, onPick, updateBacker, relationships }){
  if (!activeUser || activeUser.role !== Roles.BACKER) {
    return (
      <EmptyState
        icon={<Users className="h-6 w-6"/>}
        title="Switch to a backer"
        subtitle="Create or select a backer user in Admin to browse drivers and pledge."
      />
    );
  }
  const me = activeUser;
  const myProfile = (id => backer => backer.id === id)(me.id);
  const backer = (users => users)(null);
  const settings = useMemo(() => {
    const record = relationships.find(r => r.backerId === me.id);
    return record || null;
  }, [relationships, me.id]);

  const my = useMemo(() => candidateDrivers.map(d => ({ d, user: users.find(u => u.id === d.id), score: pseudoRiskScore(d) })), [candidateDrivers, users]);
  const [pledge, setPledge] = useState(25);
  const [riskPref, setRiskPref] = useState(60);

  return (
    <div className="grid grid-cols-1 gap-6 md:grid-cols-3">
      <Card className="rounded-2xl shadow-sm md:col-span-2">
        <CardContent className="p-5">
          <h3 className="mb-4 text-lg font-semibold">Pick drivers</h3>
          <AnimatePresence mode="popLayout">
            {my.length ? my.slice(0,1).map(({ d, user, score }) => (
              <motion.div key={d.id} initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -10 }} className="rounded-2xl border p-4">
                <div className="flex items-center justify-between">
                  <div>
                    <div className="text-lg font-semibold">{user?.name}</div>
                    <div className="text-sm text-slate-600">{d.city} • {d.car}</div>
                  </div>
                  <Badge variant={score >= 70 ? "default" : "secondary"}>Risk {score}</Badge>
                </div>
                <div className="mt-3 grid grid-cols-2 gap-3 text-sm">
                  <InfoRow label="Age" value={d.age}/>
                  <InfoRow label="Years licensed" value={d.yearsLicensed}/>
                  <InfoRow label="Violations" value={d.violations}/>
                  <InfoRow label="Prior claims" value={d.priorClaims}/>
                  <InfoRow label="Mileage" value={`${d.annualMileage} mi`}/>
                  <InfoRow label="Ask" value={formatCurrency(d.monthlyAsk) + "/mo"}/>
                </div>
                <div className="mt-4 flex items-center justify-between rounded-xl bg-slate-50 p-3">
                  <div className="text-sm">Your pledge: <strong>{formatCurrency(pledge)}/mo</strong></div>
                  <div className="flex gap-2">
                    <Button variant="outline" onClick={() => onPick(d.id, pledge)} className="rounded-xl"><CheckCircle2 className="mr-2 h-4 w-4"/>Pick</Button>
                    <Button variant="ghost" className="rounded-xl"><XCircle className="mr-2 h-4 w-4"/>Skip</Button>
                  </div>
                </div>
                <div className="mt-4">
                  <label className="mb-1 block text-sm font-medium">Set your pledge amount</label>
                  <Slider value={[pledge]} onValueChange={(v)=>setPledge(v[0])} min={5} max={200} step={5}/>
                </div>
              </motion.div>
            )) : (
              <EmptyState title="No more drivers" subtitle="You’ve picked everyone available. Come back later." icon={<CheckCircle2 className="h-6 w-6"/>} />
            )}
          </AnimatePresence>
        </CardContent>
      </Card>

      <Card className="rounded-2xl shadow-sm">
        <CardContent className="p-5">
          <h3 className="mb-4 text-lg font-semibold">Backer preferences</h3>
          <div className="space-y-4">
            <div>
              <label className="mb-1 block text-sm font-medium">Risk preference</label>
              <Slider value={[riskPref]} onValueChange={(v)=>setRiskPref(v[0])} min={0} max={100} step={1}/>
              <div className="mt-1 text-xs text-slate-500">Higher prefers safer drivers.</div>
            </div>
            <Textarea placeholder="Short bio or thesis (optional)" onChange={(e)=>{/* no-op demo */}} />
          </div>
        </CardContent>
      </Card>
    </div>
  );
}

function AdminPanel({ users, setUsers, onCreateUser, onMonthlySettle, claims, drivers, resolveClaim, setActiveUserId }){
  const [name, setName] = useState("");
  const [role, setRole] = useState(Roles.DRIVER);
  const unresolved = claims.filter(c => !c.resolved);

  return (
    <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
      <Card className="rounded-2xl shadow-sm lg:col-span-2">
        <CardContent className="p-5">
          <h3 className="mb-3 text-lg font-semibold">Users</h3>
          <div className="mb-4 flex items-end gap-3">
            <div className="flex-1">
              <label className="mb-1 block text-sm font-medium">Name</label>
              <Input value={name} onChange={e=>setName(e.target.value)} placeholder="e.g., Dana"/>
            </div>
            <div>
              <label className="mb-1 block text-sm font-medium">Role</label>
              <select className="h-10 rounded-xl border px-3" value={role} onChange={e=>setRole(e.target.value)}>
                <option value={Roles.DRIVER}>Driver</option>
                <option value={Roles.BACKER}>Backer</option>
              </select>
            </div>
            <Button className="rounded-xl" onClick={()=>{ if(name.trim()) { onCreateUser(name.trim(), role); setName(""); }}}>Add</Button>
            <Button variant="outline" className="rounded-xl" onClick={onMonthlySettle}><DollarSign className="mr-2 h-4 w-4"/>Simulate monthly settle</Button>
          </div>

          <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
            {users.map(u => (
              <div key={u.id} className="flex items-center justify-between rounded-xl border p-3">
                <div>
                  <div className="font-semibold">{u.name}</div>
                  <div className="text-xs text-slate-500">{u.role}</div>
                </div>
                <div className="flex items-center gap-3">
                  <Badge variant="secondary">{formatCurrency(u.wallet)}</Badge>
                  <Button size="sm" variant="outline" className="rounded-xl" onClick={()=>setActiveUserId(u.id)}>Switch</Button>
                </div>
              </div>
            ))}
          </div>
        </CardContent>
      </Card>

      <Card className="rounded-2xl shadow-sm">
        <CardContent className="p-5">
          <h3 className="mb-3 text-lg font-semibold">Claims</h3>
          <div className="space-y-3">
            {claims.length === 0 && <div className="text-sm text-slate-500">No claims filed.</div>}
            {claims.map(c => {
              const driverName = users.find(u => u.id === c.driverId)?.name || "Driver";
              const risk = pseudoRiskScore(drivers.find(d=>d.id===c.driverId) || {});
              return (
                <div key={c.id} className="rounded-xl border p-3">
                  <div className="flex items-center justify-between">
                    <div>
                      <div className="font-semibold">{driverName}</div>
                      <div className="text-xs text-slate-500">Risk {risk}</div>
                    </div>
                    <Badge variant={c.resolved ? "secondary" : "default"}>{c.resolved ? "Resolved" : "Open"}</Badge>
                  </div>
                  <div className="mt-2 text-sm">{c.description}</div>
                  <div className="mt-1 text-sm">Amount: <strong>{formatCurrency(c.amount)}</strong></div>
                  {!c.resolved && (
                    <Button size="sm" className="mt-3 rounded-xl" onClick={()=>resolveClaim(c.id)}>Resolve & pay out</Button>
                  )}
                </div>
              );
            })}
          </div>
        </CardContent>
      </Card>
    </div>
  );
}

function ClaimForm({ onSubmit }){
  const [amount, setAmount] = useState(500);
  const [description, setDescription] = useState("Fender bender with parked car (demo)");
  return (
    <div className="space-y-3">
      <div>
        <label className="mb-1 block text-sm font-medium">Amount (USD)</label>
        <Input type="number" value={amount} onChange={e=>setAmount(Number(e.target.value))} min={0}/>
      </div>
      <div>
        <label className="mb-1 block text-sm font-medium">Description</label>
        <Textarea value={description} onChange={e=>setDescription(e.target.value)} />
      </div>
      <Button className="rounded-xl" onClick={()=>onSubmit(amount, description)}>Submit claim</Button>
    </div>
  );
}

function LabeledInput({ label, value, onChange }){
  return (
    <div>
      <label className="mb-1 block text-sm font-medium">{label}</label>
      <Input value={value} onChange={e=>onChange(e.target.value)} />
    </div>
  );
}

function LabeledNumber({ label, value, onChange, step=1 }){
  return (
    <div>
      <label className="mb-1 block text-sm font-medium">{label}</label>
      <Input type="number" step={step} value={value} onChange={e=>onChange(Number(e.target.value))} />
    </div>
  );
}

function InfoRow({ label, value }){
  return (
    <div className="flex items-center justify-between rounded-xl bg-white p-2 text-sm">
      <span className="text-slate-500">{label}</span>
      <span className="font-medium">{value}</span>
    </div>
  );
}

function EmptyState({ icon, title, subtitle }){
  return (
    <div className="flex flex-col items-center justify-center rounded-2xl border bg-white p-10 text-center">
      <div className="mb-3 text-slate-500">{icon}</div>
      <div className="text-lg font-semibold">{title}</div>
      <div className="mt-1 text-sm text-slate-500">{subtitle}</div>
    </div>
  );
}
