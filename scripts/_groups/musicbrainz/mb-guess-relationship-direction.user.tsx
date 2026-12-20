import { waitValueByPolling } from "#common/wait-value-by-polling"
import type { RelatableEntityT, RelationshipDialogStateT } from "typedbrainz/types"

defineUserScript({
    name: "MB: Guess relationship direction",
    description: "Guess Direction by their types. Only a few types are supported (e.g. voiced by, member of).",
    namespace: "https://rinsuki.net",
    version: "0.1.0",
    grant: "none",
    match: [
        "https://*.musicbrainz.org/artist/*/edit",
        "https://*.musicbrainz.org/artist/create",
    ],
    includeContributionURL: true,
})

const ARTIST_TYPE_ID_CHARACTER = 4
const ARTIST_TYPE_ID_GROUP = 2

const patterns = new Map<number, {cb: (e: RelatableEntityT) => boolean, backward: boolean}[]>([
    [/* member of */ 103, [{ cb: (e) => e.entityType === "artist" && e.typeID === ARTIST_TYPE_ID_GROUP, backward: false }]],
    [/* voiced by */ 292, [{ cb: (e) => e.entityType === "artist" && e.typeID === ARTIST_TYPE_ID_CHARACTER, backward: false }]],
])

let trueOldValue: RelationshipDialogStateT | undefined | null

function handleStateChange(oldValue: RelationshipDialogStateT | undefined | null, newValue: RelationshipDialogStateT | undefined | null, dispatch: (action: {type: "change-direction"}) => void) {
    if (newValue == null) {
        // useEffect の影響で一回クリアしてから新しいステートが入る
        // https://github.com/metabrainz/musicbrainz-server/blob/4ce1fbd44e5c35a605a66fb9063833d5cff817b7/root/static/scripts/relationship-editor/components/RelationshipDialogContent.js#L627-L639
        if (oldValue) trueOldValue = oldValue
        return
    }
    if (trueOldValue == null) return
    if (trueOldValue.targetEntity.target.gid === newValue.targetEntity.target.gid && trueOldValue.linkType.autocomplete.selectedItem?.entity.id === newValue.linkType.autocomplete.selectedItem?.entity.id) return
    const target = newValue.targetEntity.target
    const source = window.MB?.relationshipEditor.state?.entity
    if (source == null) return

    let shouldBackward: boolean | undefined
    const currentPatterns = patterns.get(newValue.linkType.autocomplete.selectedItem?.entity.id ?? -1)
    for (const pattern of currentPatterns ?? []) {
        let matched = null
        if (pattern.cb(target)) {
            matched = "target"
            shouldBackward = pattern.backward
        }
        if (pattern.cb(source)) {
            if (matched) {
                // conflict
                shouldBackward = undefined
                break
            }
            shouldBackward = !pattern.backward
        }
        if (shouldBackward != null) break
    }
    if (shouldBackward == null) return
    console.table({ current: newValue.backward, shouldBackward })
    if (newValue.backward !== shouldBackward) {
        dispatch({ type: "change-direction" })
    }
}

async function main() {
    const p = await waitValueByPolling(100, () => window.MB?.relationshipEditor)
    window.MB!.relationshipEditor = new Proxy(p, {
        set(target, p, newValue, receiver) {
            if (p === "relationshipDialogState") {
                const oldValue = target[p]
                try {
                    handleStateChange(oldValue, newValue, window.MB!.relationshipEditor.relationshipDialogDispatch!)
                } catch(e) {
                    console.error(e)
                    alert(`${GM_info.script.name} failed! (check browser's console)\n\n${e}`)
                }
            }
            return Reflect.set(target, p, newValue, receiver)
        },
    })
    console.log(p)
}

main()