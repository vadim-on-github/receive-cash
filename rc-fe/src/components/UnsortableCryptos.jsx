import {LocalUnsortableCryptos} from "./LocalUnsortableCryptos";
import {CloudUnsortableCryptos} from "./CloudUnsortableCryptos";

export function UnsortableCryptos(props) {
    return props.pageSlug === 'draft' ? (
        <LocalUnsortableCryptos {...props} />
    ) : (
        <CloudUnsortableCryptos {...props} />
    );
}
