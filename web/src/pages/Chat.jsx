import { useEffect, useRef, useState } from 'react';
import {
  addDoc,
  collection,
  doc,
  getDoc,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  where,
} from 'firebase/firestore';
import { db } from '../lib/firebase';
import { useAuth } from '../contexts/AuthContext';

function dmIdFor(uidA, uidB) {
  return [uidA, uidB].sort().join('_');
}

export default function Chat() {
  const { profile, user } = useAuth();
  const familyId = profile.familyId;
  const [members, setMembers] = useState([]);
  const [activeContact, setActiveContact] = useState(null); // null = family group

  useEffect(() => {
    const q = query(collection(db, 'users'), where('familyId', '==', familyId));
    return onSnapshot(q, (snap) =>
      setMembers(
        snap.docs
          .map((d) => ({ id: d.id, ...d.data() }))
          .filter((m) => m.id !== user.uid)
      )
    );
  }, [familyId, user.uid]);

  return (
    <div className="chat-layout">
      <div className="chat-sidebar card">
        <div
          className={`chat-contact ${!activeContact ? 'active' : ''}`}
          onClick={() => setActiveContact(null)}
        >
          👨‍👩‍👧‍👦 Family Group
        </div>
        <hr />
        {members.map((m) => (
          <div
            key={m.id}
            className={`chat-contact ${activeContact?.id === m.id ? 'active' : ''}`}
            onClick={() => setActiveContact(m)}
          >
            {m.displayName}
          </div>
        ))}
      </div>
      <div className="chat-thread card">
        {activeContact ? (
          <DmThread key={activeContact.id} contact={activeContact} />
        ) : (
          <GroupThread familyId={familyId} />
        )}
      </div>
    </div>
  );
}

function MessageList({ messages, myUid, emptyLabel }) {
  const bottomRef = useRef(null);
  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages.length]);

  return (
    <div className="chat-messages">
      {messages.length === 0 && <p className="muted">{emptyLabel}</p>}
      {messages.map((m) => (
        <div key={m.id} className={`chat-message ${m.senderUid === myUid ? 'mine' : ''}`}>
          {m.senderUid !== myUid && <div className="muted">{m.senderName}</div>}
          {m.text}
        </div>
      ))}
      <div ref={bottomRef} />
    </div>
  );
}

function GroupThread({ familyId }) {
  const { user, profile } = useAuth();
  const [messages, setMessages] = useState([]);
  const [text, setText] = useState('');

  useEffect(() => {
    const q = query(collection(db, 'families', familyId, 'messages'), orderBy('createdAt', 'asc'));
    return onSnapshot(q, (snap) => setMessages(snap.docs.map((d) => ({ id: d.id, ...d.data() }))));
  }, [familyId]);

  async function send(e) {
    e.preventDefault();
    if (!text.trim()) return;
    await addDoc(collection(db, 'families', familyId, 'messages'), {
      senderUid: user.uid,
      senderName: profile.displayName,
      text: text.trim(),
      createdAt: serverTimestamp(),
    });
    setText('');
  }

  return (
    <>
      <MessageList messages={messages} myUid={user.uid} emptyLabel="No messages yet — say hi!" />
      <form className="chat-composer" onSubmit={send}>
        <input value={text} onChange={(e) => setText(e.target.value)} placeholder="Message the family…" />
        <button className="btn btn-primary" type="submit">
          Send
        </button>
      </form>
    </>
  );
}

function DmThread({ contact }) {
  const { user, profile } = useAuth();
  const dmId = dmIdFor(user.uid, contact.id);
  const [messages, setMessages] = useState([]);
  const [text, setText] = useState('');

  useEffect(() => {
    const q = query(collection(db, 'dms', dmId, 'messages'), orderBy('createdAt', 'asc'));
    return onSnapshot(q, (snap) => setMessages(snap.docs.map((d) => ({ id: d.id, ...d.data() }))));
  }, [dmId]);

  async function send(e) {
    e.preventDefault();
    if (!text.trim()) return;
    const dmRef = doc(db, 'dms', dmId);
    const existing = await getDoc(dmRef);
    if (!existing.exists()) {
      await setDoc(dmRef, {
        participants: [user.uid, contact.id],
        createdAt: serverTimestamp(),
      });
    }
    await addDoc(collection(db, 'dms', dmId, 'messages'), {
      senderUid: user.uid,
      senderName: profile.displayName,
      text: text.trim(),
      createdAt: serverTimestamp(),
    });
    setText('');
  }

  return (
    <>
      <MessageList messages={messages} myUid={user.uid} emptyLabel={`Say hi to ${contact.displayName}!`} />
      <form className="chat-composer" onSubmit={send}>
        <input
          value={text}
          onChange={(e) => setText(e.target.value)}
          placeholder={`Message ${contact.displayName}…`}
        />
        <button className="btn btn-primary" type="submit">
          Send
        </button>
      </form>
    </>
  );
}
