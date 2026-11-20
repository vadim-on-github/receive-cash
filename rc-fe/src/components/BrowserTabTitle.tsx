import {useEffect} from "react";

export interface BrowserTabTitleProps {
    subtitle?: string;
}

const BrowserTabTitle = ({subtitle}: BrowserTabTitleProps) => {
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
