# Crystal Counter — Security Specification & TDD Plan

## 1. Data Invariants
1. **Strict Store Isolation**: Every store document `/stores/{storeId}` has `storeId == request.auth.uid` and `ownerId == request.auth.uid`. No user can read, list, create, update, or delete another shopkeeper's store or subcollections.
2. **Verified Identity**: All read/write operations require an authenticated user (`request.auth != null`) and all write operations require `request.auth.token.email_verified == true`.
3. **Orphan Prevention**: Subcollection documents (`products`, `customers`, `bills`, `payments`, `ledger`) can only be created when the parent `/stores/{storeId}` document exists.
4. **Immutable Financial Records**: Once created, `bills`, `payments`, and `ledger` entries cannot be modified or deleted by clients (`allow update, delete: if false`).
5. **Immutable Identity & Temporal Integrity**: `ownerId` and `createdAt` can never change on update. `createdAt` and `updatedAt` must strictly equal `request.time`.
6. **Price & Quantity Safety**: Product `price >= 0`, `stock >= 0`, bill `items` array bounded to `1..30` entries, `subtotal >= 0`, `total >= 0`, payment `amount > 0`.
7. **Shadow-Field Prevention**: Every `create` enforces both `hasAll(...)` and `hasOnly(...)`. Every `update` enforces `affectedKeys().hasOnly(...)` combined with the full `isValid[Entity](incoming())` helper.
8. **ID & String Poisoning Guard**: Every single-doc path variable is validated by `isValidId(id)` (`^[a-zA-Z0-9_\\-]+$`, `<= 128` chars), and every string enforces explicit `.size()` bounds matching `firebase-blueprint.json`.

## 2. The "Dirty Dozen" Adversarial Payloads
1. **Cross-tenant read**: User B attempts `get /stores/userA/products/sugar`. Expected: `PERMISSION_DENIED`.
2. **Cross-tenant list**: User B attempts `list /stores/userA/customers`. Expected: `PERMISSION_DENIED`.
3. **Identity spoofing on create**: User A creates `/stores/userA/products/p1` with `ownerId: "userB"`. Expected: `PERMISSION_DENIED`.
4. **Unverified email write**: User with `email_verified: false` attempts to create a store. Expected: `PERMISSION_DENIED`.
5. **Shadow field injection**: User A creates a customer with extra field `isAdmin: true`. Expected: `PERMISSION_DENIED`.
6. **Client timestamp forgery**: User A creates a bill with `createdAt: Timestamp(2020-01-01)`. Expected: `PERMISSION_DENIED`.
7. **Orphaned subcollection write**: User A creates `/stores/userA/products/p1` before `/stores/userA` exists. Expected: `PERMISSION_DENIED`.
8. **ID poisoning**: User A attempts to create a product with ID `bad/id$with!junk` or length `> 128`. Expected: `PERMISSION_DENIED`.
9. **Bill mutation**: User A attempts `update /stores/userA/bills/b1` to alter `total`. Expected: `PERMISSION_DENIED`.
10. **Negative price poisoning**: User A creates a product with `price: -50`. Expected: `PERMISSION_DENIED`.
11. **Oversized bill items array**: User A creates a bill with `31` line items. Expected: `PERMISSION_DENIED`.
12. **Immutable ownerId overwrite**: User A updates `/stores/userA/customers/c1` changing `ownerId`. Expected: `PERMISSION_DENIED`.

## 3. Verification Checklist
- Validate `DRAFT_firestore.rules` and `firestore.rules` with `eslint` using `@firebase/eslint-plugin-security-rules`.
- Confirm every blueprint collection has a matching `match` block.
- Confirm every `allow list` validates `resource.data.ownerId == request.auth.uid`.
- Confirm no `allow update` omits `isValid[Entity](incoming())`.
