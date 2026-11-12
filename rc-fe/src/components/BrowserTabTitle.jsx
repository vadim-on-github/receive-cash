import React, {useEffect} from "react";

const BrowserTabTitle = ({subtitle}) => {
    useEffect(() => {
        if (subtitle && subtitle !== '') {
            const prevTitle = document.title;
            document.title = subtitle + ' - ' + import.meta.env.VITE_SITE_NAME;
            return () => {
                document.title = prevTitle;
            };
        }
    });
    return <></>;
};

export default BrowserTabTitle;
